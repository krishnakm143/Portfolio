import {rupees} from "../shared/money.js";
import {PAYMENT_METHODS} from "../shared/contacts.js";
import {csv} from "./csv.js";
import {lock} from "./db.js";
import {conflict, file, invalid, notFound} from "./http.js";
import {lockMember, memberDetail} from "./member-detail.js";
import {choiceOf, dayOf, offsetOf, PAGE} from "./query.js";
import {parse, paymentFields, reason, requestId, z} from "./validate.js";

const PAYMENTS = `
  select p.id, p.receipt_no as "receiptNo", p.member_id as "memberId", m.name as "memberName", p.membership_id as "membershipId",
    s.plan_name as "planName", p.amount, p.method, p.paid_on as "paidOn", p.note, u.name as "createdBy", p.created_at as "createdAt",
    p.cancelled_at as "cancelledAt", p.cancel_reason as "cancelReason"
  from payments p
  join members m on m.id = p.member_id
  join users u on u.id = p.created_by
  left join memberships s on s.id = p.membership_id`;

export async function paymentById(q, id) {
  const {rows} = await q.query(`${PAYMENTS} where p.id = $1`, [id]);
  return rows[0];
}

/** Saves a payment. Call with the member locked, so that a second tap waits and then finds the first one. */
export async function savePayment(ctx, q, {memberId, membershipId = null, requestId: request, amount, method, paidOn, note}) {
  const {rows: [known]} = await q.query("select id, member_id, amount, method from payments where request_id = $1", [request]);
  if (known) {
    if (known.member_id !== memberId) throw invalid({requestId: "Yeh requestId pehle use ho chuka hai."});
    const saved = await paymentById(q, known.id);
    if (known.amount !== amount || known.method !== method) {
      throw conflict(saved, `Yeh payment pehle hi ${rupees(known.amount)} save ho chuka hai. Member ka page dekhein.`);
    }
    return saved;
  }
  // Counted under a lock and not by a sequence: a sequence leaves a gap when a save fails, and a missing receipt looks like missing cash.
  await lock(q, "receipt");
  const {rows: [{id}]} = await q.query(
    `insert into payments (receipt_no, member_id, membership_id, amount, method, paid_on, note, request_id, created_by)
     values ((select coalesce(max(receipt_no), 0) + 1 from payments), $1, $2, $3, $4, $5, $6, $7, $8) returning id`,
    [memberId, membershipId, amount, method, paidOn, note, request, ctx.user.id]
  );
  return paymentById(q, id);
}

export async function addPayment(ctx) {
  const values = parse(z.object({...paymentFields(ctx.today), requestId}), ctx.body);
  return ctx.db.tx(async q => {
    const {id: memberId} = await lockMember(q, ctx.params.id);
    const payment = await savePayment(ctx, q, {...values, memberId});
    return {member: await memberDetail(q, memberId, ctx.today), payment};
  });
}

export async function cancelPayment(ctx) {
  const values = parse(z.object({reason}), ctx.body);
  return ctx.db.tx(async q => {
    const {rows: [payment]} = await q.query("select member_id from payments where id = $1", [ctx.params.id]);
    if (!payment) throw notFound("Yeh payment nahi mila.");
    const member = await lockMember(q, payment.member_id);
    // A second tap keeps the first time and reason.
    await q.query("update payments set cancelled_at = $2::timestamptz, cancel_reason = $3 where id = $1 and cancelled_at is null",
      [ctx.params.id, ctx.now.toISOString(), values.reason]);
    return {member: await memberDetail(q, member.id, ctx.today)};
  });
}

function filtered(ctx) {
  const params = [];
  const conditions = ["true"];
  const from = dayOf(ctx.query, "from");
  const to = dayOf(ctx.query, "to");
  const method = choiceOf(ctx.query, "method", PAYMENT_METHODS, "");
  if (from) conditions.push(`p.paid_on >= $${params.push(from)}::date`);
  if (to) conditions.push(`p.paid_on <= $${params.push(to)}::date`);
  if (method) conditions.push(`p.method = $${params.push(method)}`);
  return {where: conditions.join(" and "), params};
}

const ORDER = "order by p.paid_on desc, p.id desc";

export async function listPayments(ctx) {
  const offset = offsetOf(ctx.query);
  const {where, params} = filtered(ctx);
  const {rows: groups} = await ctx.db.query(
    `select p.method, count(*) as total, coalesce(sum(p.amount) filter (where p.cancelled_at is null), 0) as sum
     from payments p where ${where} group by p.method`, params);
  const {rows: payments} = await ctx.db.query(
    `${PAYMENTS} where ${where} ${ORDER} limit ${PAGE} offset $${params.length + 1}`, [...params, offset]);
  const byMethod = Object.fromEntries(PAYMENT_METHODS.map(method => [method, groups.find(group => group.method === method)?.sum ?? 0]));
  return {
    payments,
    total: groups.reduce((sum, group) => sum + group.total, 0),
    sum: groups.reduce((sum, group) => sum + group.sum, 0),
    byMethod
  };
}

export async function paymentsFile(ctx) {
  const {where, params} = filtered(ctx);
  const {rows} = await ctx.db.query(`${PAYMENTS} where ${where} ${ORDER}`, params);
  return file(csv([
    ["Receipt no", "Date", "Naam", "Rakam", "Tareeka", "Plan", "Note", "Kisne liya", "Cancel hua", "Cancel ki wajah"],
    ...rows.map(row => [row.receiptNo, row.paidOn, row.memberName, row.amount, row.method, row.planName, row.note, row.createdBy,
      row.cancelledAt ? "haan" : "", row.cancelReason])
  ]), `payments-${ctx.today}.csv`);
}
