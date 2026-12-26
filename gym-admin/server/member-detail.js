import {addDays} from "../shared/dates.js";
import {isoTime} from "./db.js";
import {notFound, Refusal} from "./http.js";
import {advanceOf, MEMBERS, toRow} from "./rows.js";

const missing = () => notFound("This member was not found. They may have been deleted.");
const withTimes = rows => rows.map(row => ({
  ...row,
  createdAt: isoTime(row.createdAt),
  ...("cancelledAt" in row && {cancelledAt: isoTime(row.cancelledAt)})
}));

/** Holds the member until the transaction ends, so two saves for one person run one after the other. */
export async function lockMember(q, id) {
  const {rows} = await q.query("select id, phone, version, archived_at from members where id = $1 and deleted_at is null for update", [id]);
  if (!rows.length) throw missing();
  return rows[0];
}

export function refuseArchived(member) {
  if (member.archived_at) throw new Refusal(400, "invalid", "This member is in the archive. Bring them back first, then add a membership.");
}

/** Contact history as JSON, for a member or an enquiry. */
export const CONTACTS = `
  select c.id, c.kind, c.outcome, c.note, c.next_follow_up_on as "nextFollowUpOn", u.name as "createdBy", c.created_at as "createdAt"
  from contacts c join users u on u.id = c.created_by`;

export async function memberDetail(q, id, today) {
  const {rows: [row]} = await q.query(`${MEMBERS} and m.id = $2`, [today, id]);
  if (!row) throw missing();
  // One round trip for the four histories.
  const {rows: [history]} = await q.query(
    `select
      (select coalesce(json_agg(x), '[]') from (
        select s.id, s.plan_id as "planId", s.plan_name as "planName", s.starts_on as "startsOn", s.ends_on as "endsOn", s.price, s.discount,
          u.name as "createdBy", s.created_at as "createdAt", s.cancelled_at as "cancelledAt", s.cancel_reason as "cancelReason"
        from memberships s join users u on u.id = s.created_by where s.member_id = $1 order by s.starts_on desc, s.id desc) x) as memberships,
      (select coalesce(json_agg(x), '[]') from (
        select p.id, p.receipt_no as "receiptNo", p.member_id as "memberId", $4::text as "memberName", p.membership_id as "membershipId",
          s.plan_name as "planName", p.amount, p.method, p.paid_on as "paidOn", p.note, u.name as "createdBy", p.created_at as "createdAt",
          p.cancelled_at as "cancelledAt", p.cancel_reason as "cancelReason"
        from payments p join users u on u.id = p.created_by left join memberships s on s.id = p.membership_id
        where p.member_id = $1 order by p.paid_on desc, p.id desc) x) as payments,
      (select coalesce(json_agg(x), '[]') from (${CONTACTS} where c.member_id = $1 order by c.created_at desc, c.id desc) x) as contacts,
      (select coalesce(json_agg(x.day), '[]') from (
        select day from attendance where member_id = $1 and day > $2::date and day <= $3::date order by day desc) x) as visits`,
    [id, addDays(today, -60), today, row.name]
  );
  return {
    ...toRow(row),
    gender: row.gender,
    address: row.address,
    notes: row.notes,
    joinedOn: row.joined_on,
    version: row.version,
    archivedAt: row.archived_at,
    advance: advanceOf(row),
    memberships: withTimes(history.memberships),
    payments: withTimes(history.payments),
    contacts: withTimes(history.contacts),
    visits: history.visits
  };
}
