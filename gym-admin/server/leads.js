import {lock} from "./db.js";
import {duplicatePhone, notFound} from "./http.js";
import {CONTACTS} from "./member-detail.js";
import {applyChanges, versionField} from "./members.js";
import {choiceOf, offsetOf, PAGE} from "./query.js";
import {searchFor} from "./rows.js";
import {flag, followUp, line, oneOf, paragraph, parse, phone, z} from "./validate.js";

export const LEADS = `
  select id, name, phone, source, interest, notes, status, next_follow_up_on as "nextFollowUpOn", member_id as "memberId", version,
    created_at as "createdAt"
  from leads`;

const ORDERS = {
  all: "status = 'open' desc, next_follow_up_on nulls last, id desc",
  open: "next_follow_up_on nulls last, id desc",
  joined: "id desc",
  lost: "id desc"
};

export async function leadDetail(q, id) {
  const {rows: [lead]} = await q.query(`${LEADS} where id = $1`, [id]);
  if (!lead) throw notFound("This enquiry was not found. It may have been deleted.");
  const {rows: contacts} = await q.query(`${CONTACTS} where c.lead_id = $1 order by c.created_at desc, c.id desc`, [id]);
  return {...lead, contacts};
}

export async function lockLead(q, id) {
  const {rows: [lead]} = await q.query("select id, status from leads where id = $1 for update", [id]);
  if (!lead) throw notFound("This enquiry was not found. It may have been deleted.");
  return lead;
}

export async function listLeads(ctx) {
  const status = choiceOf(ctx.query, "status", Object.keys(ORDERS), "all");
  const offset = offsetOf(ctx.query);
  const params = [];
  const conditions = [searchFor(ctx.query.get("q") ?? "", params)];
  if (status !== "all") conditions.push(`status = $${params.push(status)}`);
  const where = conditions.join(" and ");
  const {rows: [{total}]} = await ctx.db.query(`select count(*) as total from leads where ${where}`, params);
  const {rows} = await ctx.db.query(
    `${LEADS} where ${where} order by ${ORDERS[status]} limit ${PAGE} offset $${params.length + 1}`, [...params, offset]);
  return {leads: rows, total};
}

// An enquiry can match a member or another open enquiry, so `existing` also says which of the two it is.
async function refuseDuplicate(q, number, exceptId = null) {
  await lock(q, `phone ${number}`);
  const {rows} = await q.query(
    `select * from (
       select id, name, 'member' as type, 1 as place from members where phone = $1 and deleted_at is null
       union all
       select id, name, 'lead', 2 from leads where phone = $1 and status = 'open' and id is distinct from $2
     ) found order by place, id limit 1`, [number, exceptId]);
  if (!rows.length) return;
  const {id, name, type} = rows[0];
  throw duplicatePhone({id, name, type});
}

const fields = today => ({
  name: line(80, "Enter a name."),
  phone,
  source: line(60),
  interest: line(200),
  notes: paragraph(2000),
  nextFollowUpOn: followUp(today),
  allowDuplicate: flag
});

export async function addLead(ctx) {
  const values = parse(z.object({...fields(ctx.today), allowDuplicate: flag.default(false)}), ctx.body);
  return ctx.db.tx(async q => {
    if (!values.allowDuplicate) await refuseDuplicate(q, values.phone);
    const {rows: [{id}]} = await q.query(
      "insert into leads (name, phone, source, interest, notes, next_follow_up_on) values ($1, $2, $3, $4, $5, $6) returning id",
      [values.name, values.phone, values.source, values.interest, values.notes, values.nextFollowUpOn]);
    return {lead: await leadDetail(q, id)};
  });
}

export const showLead = async ctx => ({lead: await leadDetail(ctx.db, ctx.params.id)});

const COLUMNS = {
  name: "name", phone: "phone", source: "source", interest: "interest", notes: "notes", status: "status", nextFollowUpOn: "next_follow_up_on"
};

export async function changeLead(ctx) {
  const {allowDuplicate, ...values} = parse(
    z.object({...fields(ctx.today), status: oneOf(["open", "lost"], "Pick open or closed. To add this person as a member, press 'Make member'.")})
      .partial().extend({version: versionField}), ctx.body);
  return ctx.db.tx(async q => {
    await lockLead(q, ctx.params.id);
    const current = await leadDetail(q, ctx.params.id);
    if (values.version === current.version) {
      if (current.status === "joined") {
        // It is a member now; its follow-ups live on the member's page.
        delete values.status;
        delete values.nextFollowUpOn;
      }
      if (values.status === "lost") values.nextFollowUpOn = null;
      if (values.phone !== undefined && values.phone !== current.phone && !allowDuplicate) await refuseDuplicate(q, values.phone, current.id);
    }
    await applyChanges(q, "leads", COLUMNS, current, values);
    return {lead: await leadDetail(q, current.id)};
  });
}

export async function deleteLead(ctx) {
  await ctx.db.tx(async q => {
    const {id} = await lockLead(q, ctx.params.id);
    // Calls made to someone who then joined stay on the member's page.
    await q.query("delete from contacts where lead_id = $1 and member_id is null", [id]);
    await q.query("update contacts set lead_id = null where lead_id = $1", [id]);
    await q.query("delete from leads where id = $1", [id]);
  });
  return {ok: true};
}
