import {newPassword, username} from "./auth.js";
import {invalid, notFound} from "./http.js";
import {hashPassword} from "./passwords.js";
import {endSessionsOf} from "./sessions.js";
import {flag, line, oneOf, parse, z} from "./validate.js";

const role = oneOf(["owner", "staff"], "Owner ya staff chunein.");
const fields = {name: line(80, "Naam likhein."), username, password: newPassword, role, active: flag};
const newUser = z.object({...fields, active: flag.default(true)});
const changes = z.object(fields).partial();

const COLUMNS = "id, name, username, role, active";
const taken = error => {
  if (error.code === "23505") throw invalid({username: "Yeh username pehle se hai."});
  throw error;
};

export async function listUsers(ctx) {
  const {rows} = await ctx.db.query(`select ${COLUMNS} from users order by active desc, role, lower(name), id`);
  return {users: rows};
}

export async function addUser(ctx) {
  const values = parse(newUser, ctx.body);
  const {rows: [user]} = await ctx.db.query(
    `insert into users (name, username, password_hash, role, active) values ($1, $2, $3, $4, $5) returning ${COLUMNS}`,
    [values.name, values.username, await hashPassword(values.password), values.role, values.active]
  ).catch(taken);
  return {user};
}

export async function changeUser(ctx) {
  const values = parse(changes, ctx.body);
  const hash = values.password ? await hashPassword(values.password) : null;
  return ctx.db.tx(async q => {
    // Every owner is locked, so two owners cannot switch each other off at the same moment.
    const {rows: owners} = await q.query("select id from users where role = 'owner' and active order by id for update");
    const {rows: [before]} = await q.query(`select ${COLUMNS} from users where id = $1 for update`, [ctx.params.id]);
    if (!before) throw notFound("Yeh login nahi mila.");
    const after = {...before, ...values};
    const losesOwner = before.role === "owner" && before.active && !(after.role === "owner" && after.active);
    if (losesOwner && !owners.some(owner => owner.id !== before.id)) {
      const message = "Kam se kam ek active owner zaroori hai.";
      throw invalid(after.active ? {role: message} : {active: message});
    }
    const {rows: [user]} = await q.query(
      `update users set name = $2, username = $3, role = $4, active = $5, password_hash = coalesce($6, password_hash)
       where id = $1 returning ${COLUMNS}`,
      [before.id, after.name, after.username, after.role, after.active, hash]
    ).catch(taken);
    if (!user.active) await endSessionsOf(q, user.id);
    else if (hash) await endSessionsOf(q, user.id, user.id === ctx.user.id ? ctx.token : null);
    return {user};
  });
}
