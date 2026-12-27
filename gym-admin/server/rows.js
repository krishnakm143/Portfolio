import {cleanPhone, plainDigits} from "../shared/phone.js";

// What the lists and the member page know about a member, worked out from memberships, payments and visits.
// $1 is always today.

export const ENDING_DAYS = 7;

export const MEMBERS = `
  select m.id, m.name, m.phone, m.gender, m.birth_date, m.address, m.notes, m.joined_on, m.next_follow_up_on, m.archived_at,
    m.version, last.plan_name, last.ends_on, last.ends_on - $1::date as days_left,
    coalesce(charged.total, 0) - coalesce(paid.total, 0) as balance,
    visited.last_visit, coalesce(visited.last_visit = $1::date, false) as came_today
  from members m
  left join lateral (
    select plan_name, ends_on from memberships where member_id = m.id and cancelled_at is null order by ends_on desc, id desc limit 1
  ) last on true
  left join lateral (
    select sum(price - discount) as total from memberships where member_id = m.id and cancelled_at is null
  ) charged on true
  left join lateral (
    select sum(amount) as total from payments where member_id = m.id and cancelled_at is null
  ) paid on true
  left join lateral (select max(day) as last_visit from attendance where member_id = m.id) visited on true
  where m.deleted_at is null`;

function statusOf(row) {
  if (row.archived_at) return "archived";
  if (row.days_left === null) return "none";
  if (row.days_left < 0) return "ended";
  return row.days_left <= ENDING_DAYS ? "ending" : "active";
}

export const toRow = row => ({
  id: row.id,
  name: row.name,
  phone: row.phone,
  planName: row.plan_name,
  endsOn: row.ends_on,
  daysLeft: row.days_left,
  due: Math.max(row.balance, 0),
  status: statusOf(row),
  lastVisit: row.last_visit,
  birthDate: row.birth_date,
  nextFollowUpOn: row.next_follow_up_on,
  cameToday: row.came_today
});

export const advanceOf = row => Math.max(-row.balance, 0);

/** Search by name or by any part of the phone number. Adds its values to `params` and gives back the condition. */
export function searchFor(text, params, table = "") {
  const q = text.normalize("NFC").replace(/\u0000/g, "").trim().replace(/\s+/g, " ").slice(0, 100);
  if (!q) return "true";
  const name = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  const digits = plainDigits(q).replace(/[\s()+.-]/g, "");
  const parts = [`${table}name ilike $${params.push(name)}`];
  if (/^\d{3,}$/.test(digits)) {
    const number = cleanPhone(q) ?? (/^\s*\+91/.test(plainDigits(q)) ? digits.slice(2) : digits.replace(/^0/, ""));
    parts.push(`${table}phone like $${params.push(`%${number}%`)}`);
  }
  return `(${parts.join(" or ")})`;
}
