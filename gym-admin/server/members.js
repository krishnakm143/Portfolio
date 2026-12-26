import {csv} from "./csv.js";
import {lock} from "./db.js";
import {conflict, duplicatePhone, file, notFound} from "./http.js";
import {lockMember, memberDetail} from "./member-detail.js";
import {saveMembership, savedBefore, withPayment} from "./memberships.js";
import {choiceOf, offsetOf, PAGE} from "./query.js";
import {advanceOf, ENDING_DAYS, MEMBERS, searchFor, toRow} from "./rows.js";
import {
  birthDate, flag, followUp, gender, id, joinedOn, line, membershipBody, number, paragraph, parse, phone, z
} from "./validate.js";

const DELETED_NAME = "Hataya gaya member";

const fields = today => ({
  name: line(80, "Naam likhein."),
  phone,
  gender,
  birthDate: birthDate(today),
  address: line(300),
  notes: paragraph(2000),
  joinedOn: joinedOn(today)
});

const LISTS = {
  all: {where: "archived_at is null", order: "lower(name), id"},
  // Everyone whose membership still runs, so the count is the one shown on the home screen. "ending" is a part of it.
  active: {where: "archived_at is null and days_left >= 0", order: "lower(name), id"},
  ending: {where: `archived_at is null and days_left between 0 and ${ENDING_DAYS}`, order: "days_left, lower(name), id"},
  ended: {where: "archived_at is null and days_left < 0", order: "days_left desc, lower(name), id"},
  none: {where: "archived_at is null and days_left is null", order: "lower(name), id"},
  due: {where: "archived_at is null and balance > 0", order: "balance desc, lower(name), id"},
  archived: {where: "archived_at is not null", order: "archived_at desc, id"}
};

export async function listMembers(ctx) {
  const {where, order} = LISTS[choiceOf(ctx.query, "status", Object.keys(LISTS), "all")];
  const offset = offsetOf(ctx.query);
  const params = [ctx.today];
  const search = searchFor(ctx.query.get("q") ?? "", params, "m.");
  const from = `from (${MEMBERS} and ${search}) member where ${where}`;
  const {rows} = await ctx.db.query(
    `select *, count(*) over () as total ${from} order by ${order} limit ${PAGE} offset $${params.length + 1}`, [...params, offset]);
  let total = rows[0]?.total ?? 0;
  // Past the last page there is no row to carry the count.
  if (!rows.length && offset) total = (await ctx.db.query(`select count(*) as total ${from}`, params)).rows[0].total;
  return {members: rows.map(toRow), total};
}

async function refuseDuplicate(q, number, exceptId = null) {
  // Held until the end, so the same person added on two phones at once is noticed.
  await lock(q, `phone ${number}`);
  const {rows} = await q.query(
    "select id, name from members where phone = $1 and deleted_at is null and id is distinct from $2 order by archived_at nulls first, id limit 1",
    [number, exceptId]);
  if (rows.length) throw duplicatePhone(rows[0]);
}

const newMember = today => z.object({
  ...fields(today),
  joinedOn: joinedOn(today).default(today),
  allowDuplicate: flag.default(false),
  leadId: id("Enquiry sahi nahi hai.").nullish(),
  membership: membershipBody(today).nullish()
});

export async function addMember(ctx) {
  const values = parse(newMember(ctx.today), ctx.body);
  const answer = async (q, memberId, payment) => withPayment(await memberDetail(q, memberId, ctx.today), payment);
  return ctx.db.tx(async q => {
    let lead = null;
    if (values.leadId) {
      ({rows: [lead]} = await q.query("select id, member_id, notes from leads where id = $1 for update", [values.leadId]));
      if (!lead) throw notFound("Yeh enquiry nahi mili.");
    }
    if (values.membership) {
      await lock(q, `request ${values.membership.requestId}`);
      const before = await savedBefore(q, values.membership);
      if (before) return answer(q, before.memberId, before.payment);
    }
    if (lead?.member_id) {
      const {rows: [joined]} = await q.query("select id, name, phone from members where id = $1", [lead.member_id]);
      // The same enquiry sent again after a lost reply. With a membership on it, something would go unsaved, so that is told.
      if (joined.phone === values.phone && !values.membership) return answer(q, joined.id);
      throw conflict({id: joined.id, name: joined.name}, `Yeh enquiry pehle hi member ban chuki hai: ${joined.name}.`);
    }
    if (!values.allowDuplicate) await refuseDuplicate(q, values.phone);
    const {rows: [{id: memberId}]} = await q.query(
      `insert into members (name, phone, gender, birth_date, address, notes, joined_on)
       values ($1, $2, $3, $4, $5, $6, $7) returning id`,
      [values.name, values.phone, values.gender, values.birthDate, values.address, values.notes, values.joinedOn]
    );
    if (lead) {
      await q.query("update leads set status = 'joined', member_id = $2, next_follow_up_on = null, version = version + 1 where id = $1",
        [lead.id, memberId]);
      // What was said before joining belongs on the member's page too.
      await q.query("update contacts set member_id = $2 where lead_id = $1", [lead.id, memberId]);
    }
    const payment = values.membership && await saveMembership(ctx, q, memberId, values.membership, name => `membership.${name}`);
    return answer(q, memberId, payment);
  });
}

export const showMember = async ctx => ({member: await memberDetail(ctx.db, ctx.params.id, ctx.today)});

const COLUMNS = {
  name: "name", phone: "phone", gender: "gender", birthDate: "birth_date", address: "address", notes: "notes",
  joinedOn: "joined_on", nextFollowUpOn: "next_follow_up_on"
};

/** Shared by members and enquiries. `current` is the saved row as the person sees it. */
export async function applyChanges(q, table, columns, current, {version, ...changes}) {
  const changed = Object.keys(changes).filter(name => name in columns && changes[name] !== current[name]);
  // Nothing new also covers the same save sent twice, where the version has moved on because of the first one.
  if (!changed.length) return;
  if (version !== current.version) throw conflict(current);
  const sets = changed.map((name, i) => `${columns[name]} = $${i + 2}`);
  await q.query(`update ${table} set ${sets.join(", ")}, version = version + 1 where id = $1`,
    [current.id, ...changed.map(name => changes[name])]);
}

export const versionField = number(1, 2_147_483_647, "version chahiye.");

export async function changeMember(ctx) {
  const {today} = ctx;
  const {allowDuplicate, ...values} = parse(
    z.object({...fields(today), nextFollowUpOn: followUp(today), allowDuplicate: flag}).partial().extend({version: versionField}), ctx.body);
  return ctx.db.tx(async q => {
    await lockMember(q, ctx.params.id);
    const current = await memberDetail(q, ctx.params.id, today);
    const newPhone = values.phone !== undefined && values.phone !== current.phone;
    if (newPhone && values.version === current.version && !allowDuplicate) await refuseDuplicate(q, values.phone, current.id);
    await applyChanges(q, "members", COLUMNS, current, values);
    return {member: await memberDetail(q, current.id, today)};
  });
}

export async function archiveMember(ctx) {
  return ctx.db.tx(async q => {
    await lockMember(q, ctx.params.id);
    await q.query("update members set archived_at = coalesce(archived_at, $2::timestamptz) where id = $1", [ctx.params.id, ctx.now.toISOString()]);
    return {member: await memberDetail(q, ctx.params.id, ctx.today)};
  });
}

export async function restoreMember(ctx) {
  return ctx.db.tx(async q => {
    await lockMember(q, ctx.params.id);
    await q.query("update members set archived_at = null where id = $1", [ctx.params.id]);
    return {member: await memberDetail(q, ctx.params.id, ctx.today)};
  });
}

/** The person goes, the money stays. Notes and reasons go too, because people write names in them. */
export async function deleteMember(ctx) {
  await ctx.db.tx(async q => {
    const {id: memberId} = await lockMember(q, ctx.params.id);
    await q.query("delete from attendance where member_id = $1", [memberId]);
    await q.query("delete from contacts where member_id = $1 or lead_id in (select id from leads where member_id = $1)", [memberId]);
    await q.query("delete from leads where member_id = $1", [memberId]);
    await q.query("update payments set note = '', cancel_reason = '' where member_id = $1", [memberId]);
    await q.query("update memberships set cancel_reason = '' where member_id = $1", [memberId]);
    await q.query(
      `update members set name = $2, phone = '', gender = null, birth_date = null, address = '', notes = '', next_follow_up_on = null,
         deleted_at = $3::timestamptz, version = version + 1 where id = $1`,
      [memberId, DELETED_NAME, ctx.now.toISOString()]);
  });
  return {ok: true};
}

export async function membersFile(ctx) {
  const {rows} = await ctx.db.query(`${MEMBERS} order by lower(m.name), m.id`, [ctx.today]);
  return file(csv([
    ["Naam", "Phone", "Status", "Plan", "Aakhri din", "Baaki", "Advance", "Join date", "Birthday", "Gender", "Pata", "Notes", "Aakhri visit"],
    ...rows.map(row => {
      const shown = toRow(row);
      return [shown.name, shown.phone, shown.status, shown.planName, shown.endsOn, shown.due, advanceOf(row), row.joined_on, shown.birthDate,
        row.gender, row.address, row.notes, shown.lastVisit];
    })
  ]), `members-${ctx.today}.csv`);
}
