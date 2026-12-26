import {addDays, membershipEnd} from "../shared/dates.js";
import {lock} from "./db.js";
import {hashPassword} from "./passwords.js";

// An invented gym for trying things out. Only the development plugin and the tests load this file.

const PLANS = [
  ["1 mahina", "month", 1, 1000, true],
  ["3 mahine", "month", 3, 2700, true],
  ["6 mahine", "month", 6, 4800, true],
  ["1 saal", "month", 12, 8500, true],
  ["10 din trial", "day", 10, 300, true],
  ["Purana student plan", "month", 1, 700, false]
];

// endsIn: days until the last day. seen: days since the last visit. owes: rupees not yet paid. before: earlier memberships of the same plan.
const MEMBERS = [
  {name: "Aarav Deshmukh", gender: "male", plan: 1, endsIn: 48, seen: 0, before: 2},
  {name: "Kavya Bhosale", gender: "female", plan: 0, endsIn: 3, seen: 1, before: 4},
  {name: "रोहन शिंदे", gender: "male", plan: 0, endsIn: 12, seen: 0, owes: 500, before: 1},
  {name: "Imran Qureshi", gender: "male", plan: 2, endsIn: 95, seen: 2, owes: 1800},
  {name: "Sneha Kulthe", gender: "female", plan: 1, endsIn: 0, seen: 0, before: 1, notes: "Subah 6 baje wali batch."},
  {name: "Harpreet Gill", gender: "male", plan: 3, endsIn: 210, seen: 1, discount: 500},
  {name: "सुनीता वाघ", gender: "female", plan: 0, endsIn: 6, seen: 3, before: 2, birthday: 0},
  {name: "Vikrant Solanki", gender: "male", plan: 0, endsIn: -4, seen: 5, before: 3},
  {name: "Neha Tambe", gender: "female", plan: 1, endsIn: -18, seen: 21, before: 1, followUp: 0},
  {name: "Farhan Sheikh", gender: "male", plan: 0, endsIn: -9, seen: 10, owes: 400, before: 2},
  {name: "Pooja Rathod", gender: "female", plan: 1, endsIn: 33, seen: 11, before: 1},
  {name: "Manish Yadav", gender: "male", plan: 2, endsIn: 120, seen: 23, notes: "Ghutne mein dard, squats halke."},
  {name: "दीपक चौहान", gender: "male", plan: 0, endsIn: 19, seen: 8, owes: 1000},
  {name: "Anjali Menon", gender: "female", plan: 3, endsIn: 301, seen: 0, birthday: 0},
  {name: "Joseph Fernandes", gender: "male", plan: 0, endsIn: 25, seen: 0, before: 5},
  {name: "Ritu Agarwal", gender: "female", plan: 1, endsIn: 71, seen: 2, owes: 700, followUp: -1},
  {name: "Sameer Joshi", gender: "male", plan: 0, endsIn: 7, seen: 1, before: 1},
  {name: "Lakshmi Iyer", gender: "female", plan: 2, endsIn: 64, seen: 4, before: 1},
  {name: "Arjun Thakre", gender: "male", plan: 0, endsIn: -31, seen: 34, before: 2},
  {name: "प्रिया गायकवाड", gender: "female", plan: 1, endsIn: 57, seen: 0},
  {name: "Gurleen Sandhu", gender: "female", plan: 0, endsIn: 28, seen: 1, birthday: 3},
  {name: "Yusuf Ansari", gender: "male", plan: 4, endsIn: 5, seen: 0, notes: "Trial par hai."},
  {name: "Tanvi Pawar", gender: "female", plan: 0, endsIn: -52, seen: 55, before: 1},
  {name: "Rakesh Verma", gender: "male", plan: 1, endsIn: 14, seen: 3, owes: 1200, before: 2},
  {name: "Meera Nair", gender: "female", plan: 2, endsIn: 143, seen: 2, discount: 300},
  {name: "Kunal Bhatt", gender: "male", plan: 0, endsIn: 21, seen: 1, advance: 1000},
  {name: "Shabnam Pathan", gender: "female", plan: null, joined: 0},
  {name: "Omkar Salunkhe", gender: "male", plan: null, joined: 2, followUp: 1},
  {name: "Divya Rao", gender: "female", plan: 0, endsIn: -140, seen: 150, before: 3, archived: 100},
  {name: "Bhavesh Patel", gender: "male", plan: 1, endsIn: -210, seen: 230, archived: 180},
  {name: "Nikhil Chandrasekhar Vishwanathan", gender: "male", plan: 0, endsIn: 16, seen: 0, before: 1, address: "Flat 12, Shanti Apartment, station ke paas"}
];

const LEADS = [
  {name: "Suresh Kamble", source: "Walk-in", interest: "3 mahine ka plan", next: 0, contacts: [[2, "visit", "talked", "Gym dekh liya, ghar par poochh kar batayenge."]]},
  {name: "Ayesha Khan", source: "Instagram", interest: "Ladies batch", next: 0, contacts: []},
  {name: "मनोज पाटील", source: "Dost ne bataya", interest: "Weight loss", next: -2, contacts: [[4, "call", "no_answer", ""], [3, "whatsapp", "messaged", ""]]},
  {name: "Tejas Gokhale", source: "Google", interest: "Personal training", next: 3, contacts: [[1, "call", "call_later", "Exam ke baad."]]},
  {name: "Ruchi Saxena", source: "Walk-in", interest: "1 mahina", next: null, contacts: []},
  {name: "Prakash Mane", source: "Poster", interest: "", next: null, status: "lost", contacts: [[9, "call", "not_interested", "Doosra gym join kar liya."]]}
];

const METHODS = ["cash", "upi", "upi", "cash", "card", "upi", "bank"];

/** The start day that makes a plan end on the given day, or as near as months allow. */
function startFor(end, [, unit, count]) {
  let start = addDays(end, unit === "day" ? 1 - count : -31 * count - 1);
  while (membershipEnd(start, unit, count) < end) start = addDays(start, 1);
  return start;
}

const atTen = day => `${day}T10:00:00+05:30`;

/** Fills an empty, migrated database. Does nothing and answers false when anyone has used it already. */
export async function addSampleData(db, today) {
  const [ownerHash, deskHash] = await Promise.all([hashPassword("owner-pass-1"), hashPassword("desk-pass-1")]);
  return db.tx(async q => {
    await lock(q, "setup");
    const {rows: [{used}]} = await q.query(
      "select exists (select 1 from users) or exists (select 1 from members) or exists (select 1 from plans) or exists (select 1 from leads) as used");
    if (used) return false;

    const insert = async (table, row) => {
      const names = Object.keys(row);
      const {rows} = await q.query(
        `insert into ${table} (${names.join(", ")}) values (${names.map((_, i) => `$${i + 1}`).join(", ")}) returning *`, Object.values(row));
      return rows[0];
    };

    const owner = await insert("users", {name: "Udaan Owner", username: "owner", password_hash: ownerHash, role: "owner"});
    const desk = await insert("users", {name: "Front Desk", username: "desk", password_hash: deskHash, role: "staff"});
    await q.query(
      "update settings set gym_name = 'Udaan Fitness', gym_phone = '9000000999', upi_id = 'udaanfitness@example', upi_name = 'Udaan Fitness' where id = 1");
    const planIds = [];
    for (const [name, unit, count, price, active] of PLANS) planIds.push((await insert("plans", {name, unit, count, price, active})).id);

    const payments = [];
    const visits = [];
    let phone = 9000000000;
    for (const [i, who] of MEMBERS.entries()) {
      phone += 1;
      const plan = PLANS[who.plan];
      const periods = [];
      if (plan) {
        let end = addDays(today, who.endsIn);
        for (let n = 0; n <= (who.before ?? 0); n += 1) {
          const start = startFor(end, plan);
          periods.unshift(start);
          end = addDays(start, -1);
        }
      }
      const joined = periods[0] ?? addDays(today, -(who.joined ?? 0));
      const birthday = addDays(today, who.birthday ?? 20 + i * 11);
      // 28 at most, so that every year has the day; a birthday today keeps its own day.
      const birthDate = who.birthday === undefined
        ? `${1975 + (i * 7) % 30}-${birthday.slice(5, 7)}-${String(Math.min(28, Number(birthday.slice(8)))).padStart(2, "0")}`
        : `${1984 + (i % 4) * 4}${birthday.slice(4)}`;
      const member = await insert("members", {
        name: who.name, phone: String(phone), gender: who.gender, birth_date: birthDate, address: who.address ?? "", notes: who.notes ?? "",
        joined_on: joined, next_follow_up_on: who.followUp === undefined ? null : addDays(today, who.followUp),
        archived_at: who.archived ? atTen(addDays(today, -who.archived)) : null, created_at: atTen(joined)
      });

      for (const [n, start] of periods.entries()) {
        const last = n === periods.length - 1;
        const [name, unit, count, price] = plan;
        const discount = last ? who.discount ?? 0 : 0;
        const paidOn = start > today ? today : start;
        const membership = await insert("memberships", {
          member_id: member.id, plan_id: planIds[who.plan], plan_name: name, starts_on: start, ends_on: membershipEnd(start, unit, count), price, discount,
          request_id: `sample-membership-${member.id}-${n}`, created_by: desk.id, created_at: atTen(paidOn)
        });
        const amount = price - discount - (last ? who.owes ?? 0 : 0);
        if (amount > 0) payments.push({member_id: member.id, membership_id: membership.id, amount, paid_on: paidOn});
      }
      if (who.advance) payments.push({member_id: member.id, membership_id: null, amount: who.advance, paid_on: today});

      if (who.seen !== undefined) {
        // Most people come four or five days a week; Sundays the gym is quiet.
        for (let ago = who.seen; ago < who.seen + 60; ago += 1) {
          const day = addDays(today, -ago);
          if (day < joined) break;
          if (ago === who.seen || (new Date(day).getUTCDay() !== 0 && (ago * 7 + i * 5) % 10 < 7)) visits.push([member.id, day]);
        }
      }
      if (who.followUp !== undefined) {
        const day = addDays(today, -3);
        await insert("contacts", {
          member_id: member.id, kind: "call", outcome: who.owes ? "will_pay" : "call_later", note: who.owes ? "Salary ke baad denge." : "",
          next_follow_up_on: addDays(today, who.followUp), created_by: desk.id, created_at: atTen(day < joined ? joined : day)
        });
      }
    }

    // One mistake, cancelled with a reason, so that this can be seen too.
    payments.push({member_id: 1, membership_id: null, amount: 2700, paid_on: addDays(today, -1), cancelled_at: atTen(today), cancel_reason: "Do baar likh diya tha."});
    payments.sort((a, b) => (a.paid_on < b.paid_on ? -1 : a.paid_on > b.paid_on ? 1 : 0));
    for (const [i, payment] of payments.entries()) {
      await insert("payments", {
        ...payment, receipt_no: i + 1, method: METHODS[i % METHODS.length], request_id: `sample-payment-${i + 1}`,
        created_by: i % 3 ? desk.id : owner.id, created_at: atTen(payment.paid_on)
      });
    }
    for (const [memberId, day] of visits) await q.query("insert into attendance (member_id, day) values ($1, $2)", [memberId, day]);

    for (const lead of LEADS) {
      phone += 1;
      const {id} = await insert("leads", {
        name: lead.name, phone: String(phone), source: lead.source, interest: lead.interest, status: lead.status ?? "open",
        next_follow_up_on: lead.next === null ? null : addDays(today, lead.next), created_at: atTen(addDays(today, -(lead.contacts[0]?.[0] ?? 1) - 1))
      });
      for (const [ago, kind, outcome, note] of lead.contacts) {
        await insert("contacts", {lead_id: id, kind, outcome, note, created_by: desk.id, created_at: atTen(addDays(today, -ago))});
      }
    }
    return true;
  });
}
