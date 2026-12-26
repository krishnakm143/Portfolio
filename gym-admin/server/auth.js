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

export const username = line(30, "Enter your username.").transform(text => text.toLowerCase())
  .refine(text => /^[a-z0-9][a-z0-9._-]{2,29}$/.test(text), {error: "Use 3 to 30 characters: a-z, 0-9, dot, dash or underscore."});
export const newPassword = z.string({error: "Enter your password."})
  .min(8, {error: "Use a password with at least 8 characters."}).max(200, {error: "Use a password shorter than 200 characters."});
const typedPassword = z.string({error: "Enter your password."}).min(1, {error: "Enter your password."}).max(200, {error: "That password is wrong."});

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
    throw new Refusal(429, "slow_down", `Too many wrong tries. Try again in ${Math.ceil(seconds / 60)} minute${seconds > 60 ? "s" : ""}.`,
      {headers: {"retry-after": String(seconds)}});
  }
  await ctx.db.query("delete from login_attempts where at <= $1::timestamptz", [since]);
  return keys;
}

const forgetTries = (q, keys) =>
  q.query("delete from login_attempts where key in (select jsonb_array_elements_text($1::jsonb))", [JSON.stringify(keys)]);

const setupBody = z.object({
  setupKey: z.string({error: "Enter the setup key."}).min(1, {error: "Enter the setup key."}).max(500, {error: "That setup key is wrong."}),
  gymName: line(80, "Enter the gym's name."),
  name: line(80, "Enter your name."),
  username,
  password: newPassword
});

export async function setup(ctx) {
  const done = () => new Refusal(403, "not_allowed", "Setup is already done. Log in.");
  if (!(await sessionAnswer(ctx, null)).needsSetup) throw done();
  if (!ctx.env.SETUP_KEY) throw new Refusal(503, "not_ready", "SETUP_KEY is not set on the server. See the README.");
  const values = parse(setupBody, ctx.body);
  const keys = await countTry(ctx, []);
  if (!sameSecret(values.setupKey, ctx.env.SETUP_KEY)) throw invalid({setupKey: "That setup key is wrong."});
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

const loginBody = z.object({username: line(60, "Enter your username.").transform(text => text.toLowerCase()), password: typedPassword});

export async function login(ctx) {
  const values = parse(loginBody, ctx.body);
  const keys = await countTry(ctx, [`user:${values.username}`]);
  const {rows: [found]} = await ctx.db.query(
    "select id, name, username, role, active, password_hash from users where username = $1", [values.username]);
  const matches = await samePassword(values.password, found?.password_hash ?? NO_PASSWORD);
  if (!matches || !found?.active || !(await startSession(ctx, ctx.db, found.id, found.password_hash))) {
    throw new Refusal(401, "login", "Wrong username or password.");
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
  if (!(await samePassword(values.current, known))) throw invalid({current: "Your current password is wrong."});
  const hash = await hashPassword(values.next);
  await ctx.db.tx(async q => {
    await q.query("update users set password_hash = $2 where id = $1", [ctx.user.id, hash]);
    await endSessionsOf(q, ctx.user.id);
    if (!(await startSession(ctx, q, ctx.user.id))) throw new Refusal(401, "login", "Log in.");
    await forgetTries(q, keys);
  });
  return sessionAnswer(ctx);
}
