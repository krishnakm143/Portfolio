import {addDays} from "../shared/dates.js";
import {LEADS} from "./leads.js";
import {ENDING_DAYS, MEMBERS, toRow} from "./rows.js";

const ENDED_DAYS = 60;
const MISSING_DAYS = 7;

/** Month and day of today's birthdays. 29 February is kept on the 28th in other years. */
function birthdaysOn(today) {
  const day = today.slice(5);
  return [day, day === "02-28" && addDays(today, 1).endsWith("03-01") ? "02-29" : day];
}

// One pass over the members: the lists are flags on the same rows, and the totals cover everyone, listed or not.
const LISTS = `
  with people as materialized (
    select *, row_number() over (order by lower(name), id) as place,
      balance > 0 as in_due,
      days_left between 0 and ${ENDING_DAYS} as in_ending,
      days_left between -${ENDED_DAYS} and -1 as in_ended,
      days_left >= 0 and $1::date - last_visit >= ${MISSING_DAYS} as in_missing,
      to_char(birth_date, 'MM-DD') in ($2, $3) as in_birthdays,
      next_follow_up_on <= $1::date as in_follow_ups
    from (${MEMBERS} and m.archived_at is null) rows
  )
  select totals.*, people.*
  from (select coalesce(sum(balance) filter (where balance > 0), 0) as total_due, count(*) filter (where days_left >= 0) as total_active from people) totals
  left join people on in_due or in_ending or in_ended or in_missing or in_birthdays or in_follow_ups
  order by place`;

const byNumber = key => (a, b) => a[key] - b[key];
const byText = key => (a, b) => (a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0);

export async function showToday(ctx) {
  const {today, db} = ctx;
  const [{rows}, {rows: leads}, {rows: [money]}] = await Promise.all([
    db.query(LISTS, [today, ...birthdaysOn(today)]),
    db.query(`${LEADS} where status = 'open' and next_follow_up_on <= $1::date order by next_follow_up_on, id`, [today]),
    db.query(
      `select coalesce(sum(amount) filter (where paid_on = $1::date), 0) as today, coalesce(sum(amount), 0) as month
       from payments where cancelled_at is null and paid_on between $2::date and $1::date`, [today, `${today.slice(0, 8)}01`])
  ]);
  const listed = rows.filter(row => row.id !== null);
  const list = (flag, order) => {
    const found = listed.filter(row => row[flag]).map(toRow);
    return order ? found.sort(order) : found;
  };
  return {
    today,
    due: list("in_due", (a, b) => b.due - a.due),
    ending: list("in_ending", byNumber("daysLeft")),
    ended: list("in_ended", (a, b) => b.daysLeft - a.daysLeft),
    followUps: [
      ...list("in_follow_ups").map(row => ({type: "member", ...row})),
      ...leads.map(lead => ({type: "lead", ...lead}))
    ].sort(byText("nextFollowUpOn")),
    // The one who stopped coming most recently is the easiest to bring back.
    missing: list("in_missing", (a, b) => byText("lastVisit")(b, a)),
    birthdays: list("in_birthdays"),
    totals: {
      collectedToday: money.today,
      collectedMonth: money.month,
      due: rows[0].total_due,
      active: rows[0].total_active
    }
  };
}
