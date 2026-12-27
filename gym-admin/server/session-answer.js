import {DEFAULT_TEMPLATES} from "../shared/messages.js";

async function gymSettings(q) {
  const {rows: [row]} = await q.query("select gym_name, gym_phone, upi_id, upi_name, templates from settings where id = 1");
  return {
    name: row.gym_name,
    phone: row.gym_phone,
    upiId: row.upi_id,
    upiName: row.upi_name,
    templates: {...DEFAULT_TEMPLATES, ...row.templates}
  };
}

/** What the app needs to start: who is logged in, the gym, and today's date in India. */
export async function sessionAnswer(ctx, user = ctx.user) {
  if (user) return {user, needsSetup: false, gym: await gymSettings(ctx.db), today: ctx.today};
  const {rows} = await ctx.db.query("select not exists (select 1 from users) as needed");
  return {user: null, needsSetup: rows[0].needed, gym: null, today: ctx.today};
}
