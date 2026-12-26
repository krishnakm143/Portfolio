import {lock} from "./db.js";
import {invalid, Refusal} from "./http.js";
import {hashPassword, NO_PASSWORD, samePassword, sameSecret} from "./passwords.js";
import {sessionAnswer} from "./session-answer.js";
import {endSession, endSessionsOf, startSession} from "./sessions.js";
import {line, parse, z} from "./validate.js";

const TRIES = 5;
// A whole gym shares one internet address, so one person's typos must not stop the others from logging in.
const TRIES_PER_ADDRESS = 20;
const WINDOW_MS = 15 * 60_000;

export const username = line(30, "Username likhein.").transform(text => text.toLowerCase())
  .refine(text => /^[a-z0-9][a-z0-9._-]{2,29}$/.test(text), {error: "3 se 30 akshar: a-z, 0-9, dot, dash ya underscore."});
export const newPassword = z.string({error: "Password likhein."})
  .min(8, {error: "Password kam se kam 8 akshar ka rakhein."}).max(200, {error: "Password 200 akshar se chhota rakhein."});
const typedPassword = z.string({error: "Password likhein."}).min(1, {error: "Password likhein."}).max(200, {error: "Password galat hai."});

/**
 * Counts this try before the password is looked at, so a hundred tries sent at once cannot all pass the check.
 * A correct one is taken back with `forgetTries`.
 */
async function countTry(ctx, names) {
  const since = new Date(ctx.now.getTime() - WINDOW_MS).toISOString();
  const address = ctx.ip && `ip:${ctx.ip}`;
  const keys = [...names, ...(address ? [address] : [])].sort();
  // Setup has no username to count, so there the address keeps the strict limit.
  const most = key => (key === address && names.length ? TRIES_PER_ADDRESS : TRIES);
  const waitUntil = await ctx.db.tx(async q => {
    let latest = 0;
    for (const key of keys) {
      await lock(q, `login ${key}`);
      const {rows} = await q.query(
        "select at from login_attempts where key = $1 and at > $2::timestamptz order by at desc limit 1 offset $3",
        [key, since, most(key) - 1]
      );
      if (rows.length) latest = Math.max(latest, Date.parse(rows[0].at) + WINDOW_MS);
    }
    if (latest) return latest;
    for (const key of keys) {
      await q.query("insert into login_attempts (key, at) values ($1, $2::timestamptz)", [key, ctx.now.toISOString()]);
    }
    return 0;
  });
  if (waitUntil) {
    const seconds = Math.max(1, Math.ceil((waitUntil - ctx.now) / 1000));
    throw new Refusal(429, "slow_down", `Bahut baar galat koshish hui. ${Math.ceil(seconds / 60)} minute baad phir koshish karein.`,
      {headers: {"retry-after": String(seconds)}});
  }
  await ctx.db.query("delete from login_attempts where at <= $1::timestamptz", [since]);
  return keys;
}

const forgetTries = (q, keys) =>
  q.query("delete from login_attempts where key in (select jsonb_array_elements_text($1::jsonb))", [JSON.stringify(keys)]);

const setupBody = z.object({
  setupKey: z.string({error: "Setup key likhein."}).min(1, {error: "Setup key likhein."}).max(500, {error: "Setup key galat hai."}),
  gymName: line(80, "Gym ka naam likhein."),
  name: line(80, "Apna naam likhein."),
  username,
  password: newPassword
});

export async function setup(ctx) {
  const done = () => new Refusal(403, "not_allowed", "Setup ho chuka hai. Login karein.");
  if (!(await sessionAnswer(ctx, null)).needsSetup) throw done();
  if (!ctx.env.SETUP_KEY) throw new Refusal(503, "not_ready", "Server par SETUP_KEY set nahi hai. README dekhein.");
  const values = parse(setupBody, ctx.body);
  const keys = await countTry(ctx, []);
  if (!sameSecret(values.setupKey, ctx.env.SETUP_KEY)) throw invalid({setupKey: "Setup key galat hai."});
  const hash = await hashPassword(values.password);
  const user = await ctx.db.tx(async q => {
    await lock(q, "setup");
    const {rows: [{taken}]} = await q.query("select exists (select 1 from users) as taken");
    if (taken) throw done();
    const {rows: [row]} = await q.query(
      "insert into users (name, username, password_hash, role) values ($1, $2, $3, 'owner') returning id, name, username, role",
      [values.name, values.username, hash]
    );
    await q.query("update settings set gym_name = $1 where id = 1", [values.gymName]);
    await startSession(ctx, q, row.id);
    await forgetTries(q, keys);
    return row;
  });
  return sessionAnswer(ctx, user);
}

const loginBody = z.object({username: line(60, "Username likhein.").transform(text => text.toLowerCase()), password: typedPassword});

export async function login(ctx) {
  const values = parse(loginBody, ctx.body);
  const keys = await countTry(ctx, [`user:${values.username}`]);
  const {rows: [found]} = await ctx.db.query(
    "select id, name, username, role, active, password_hash from users where username = $1", [values.username]);
  const matches = await samePassword(values.password, found?.password_hash ?? NO_PASSWORD);
  if (!matches || !found?.active || !(await startSession(ctx, ctx.db, found.id, found.password_hash))) {
    throw new Refusal(401, "login", "Username ya password galat hai.");
  }
  await forgetTries(ctx.db, keys);
  await ctx.db.query("delete from sessions where expires_at <= $1::timestamptz", [ctx.now.toISOString()]);
  const {id, name, username: login, role} = found;
  return sessionAnswer(ctx, {id, name, username: login, role});
}

export async function logout(ctx) {
  await endSession(ctx);
  return sessionAnswer(ctx, null);
}

const passwordBody = z.object({current: typedPassword, next: newPassword});

export async function changePassword(ctx) {
  const values = parse(passwordBody, ctx.body);
  const keys = await countTry(ctx, [`password:${ctx.user.id}`]);
  const {rows: [{password_hash: known}]} = await ctx.db.query("select password_hash from users where id = $1", [ctx.user.id]);
  if (!(await samePassword(values.current, known))) throw invalid({current: "Abhi wala password galat hai."});
  const hash = await hashPassword(values.next);
  await ctx.db.tx(async q => {
    await q.query("update users set password_hash = $2 where id = $1", [ctx.user.id, hash]);
    await endSessionsOf(q, ctx.user.id);
    if (!(await startSession(ctx, q, ctx.user.id))) throw new Refusal(401, "login", "Login karein.");
    await forgetTries(q, keys);
  });
  return sessionAnswer(ctx);
}
