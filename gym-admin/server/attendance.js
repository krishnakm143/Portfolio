import {lockMember, memberDetail} from "./member-detail.js";

const change = sql => ctx => ctx.db.tx(async q => {
  const {id} = await lockMember(q, ctx.params.id);
  await q.query(sql, [id, ctx.today]);
  return {member: await memberDetail(q, id, ctx.today)};
});

export const cameToday = change("insert into attendance (member_id, day) values ($1, $2) on conflict do nothing");
export const undoToday = change("delete from attendance where member_id = $1 and day = $2");
