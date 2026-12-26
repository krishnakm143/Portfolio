import {membershipEnd, renewalStart} from "../shared/dates.js";
import {rupees} from "../shared/money.js";
import {conflict, invalid, notFound} from "./http.js";
import {lockMember, memberDetail, refuseArchived} from "./member-detail.js";
import {paymentById, savePayment} from "./payments.js";
import {membershipBody, parse, reason, z} from "./validate.js";

/**
 * What an earlier request with this ID saved, or null. The same request again gets the same answer;
 * the ID with other content is a changed form whose first try had in fact been saved, so the person is told.
 */
export async function savedBefore(q, values, memberId = null) {
  const {rows: [known]} = await q.query(
    `select s.*, p.id as payment_id, p.amount as payment_amount from memberships s
     left join payments p on p.membership_id = s.id and p.request_id = s.request_id where s.request_id = $1`, [values.requestId]);
  if (!known) return null;
  if (memberId !== null && known.member_id !== memberId) throw invalid({requestId: "This requestId has already been used."});
  const same = known.plan_id === values.planId && known.discount === values.discount &&
    (values.price === undefined || known.price === values.price) &&
    (values.startsOn === undefined || known.starts_on === values.startsOn) &&
    (values.payment?.amount ?? null) === known.payment_amount;
  if (!same) {
    const {id, member_id: owner, plan_name: planName, starts_on: startsOn, ends_on: endsOn, price, discount} = known;
    throw conflict({id, memberId: owner, planName, startsOn, endsOn, price, discount},
      `This membership is already saved: ${planName}, ${rupees(price - discount)}. See the member's page.`);
  }
  return {memberId: known.member_id, payment: known.payment_id ? await paymentById(q, known.payment_id) : null};
}

/** Membership, its payment and the receipt number, inside the caller's transaction and with the member locked. */
export async function saveMembership(ctx, q, memberId, values, at = name => name) {
  const {rows: [plan]} = await q.query("select id, name, unit, count, price, active from plans where id = $1", [values.planId]);
  if (!plan) throw invalid({[at("planId")]: "This plan was not found."});
  if (!plan.active) throw invalid({[at("planId")]: "This plan is switched off. Pick another."});
  const price = values.price ?? plan.price;
  if (values.discount > price) throw invalid({[at("discount")]: "The discount cannot be more than the price."});
  let {startsOn} = values;
  if (!startsOn) {
    const {rows: [{ends}]} = await q.query("select max(ends_on) as ends from memberships where member_id = $1 and cancelled_at is null", [memberId]);
    startsOn = renewalStart(ends, ctx.today);
  }
  const {rows: [{id}]} = await q.query(
    `insert into memberships (member_id, plan_id, plan_name, starts_on, ends_on, price, discount, request_id, created_by)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9) returning id`,
    [memberId, plan.id, plan.name, startsOn, membershipEnd(startsOn, plan.unit, plan.count), price, values.discount, values.requestId, ctx.user.id]
  );
  if (!values.payment) return null;
  return savePayment(ctx, q, {...values.payment, memberId, membershipId: id, requestId: values.requestId});
}

export const withPayment = (member, payment) => (payment ? {member, payment} : {member});

export async function addMembership(ctx) {
  const values = parse(membershipBody(ctx.today), ctx.body);
  return ctx.db.tx(async q => {
    const member = await lockMember(q, ctx.params.id);
    const before = await savedBefore(q, values, member.id);
    if (!before) refuseArchived(member);
    const payment = before ? before.payment : await saveMembership(ctx, q, member.id, values);
    return withPayment(await memberDetail(q, member.id, ctx.today), payment);
  });
}

export async function cancelMembership(ctx) {
  const values = parse(z.object({reason}), ctx.body);
  return ctx.db.tx(async q => {
    const {rows: [membership]} = await q.query("select member_id from memberships where id = $1", [ctx.params.id]);
    if (!membership) throw notFound("This membership was not found.");
    const member = await lockMember(q, membership.member_id);
    // Its payments stay and show as advance. A second tap keeps the first time and reason.
    await q.query("update memberships set cancelled_at = $2::timestamptz, cancel_reason = $3 where id = $1 and cancelled_at is null",
      [ctx.params.id, ctx.now.toISOString(), values.reason]);
    return {member: await memberDetail(q, member.id, ctx.today)};
  });
}
