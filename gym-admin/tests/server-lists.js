// @vitest-environment node
import {afterAll, beforeAll, beforeEach, describe, expect, it} from "vitest";
import {todayIn} from "../shared/dates.js";
import {addSampleData} from "../server/sample.js";
import {openGym, requestId} from "./server-kit.mjs";

let gym;
beforeAll(async () => { gym = await openGym(); });
beforeEach(() => gym.clean());
afterAll(() => gym.db.close());

const today = async () => (await gym.staff.get("/api/today")).body;
const names = rows => rows.map(row => row.name);

describe("the call list", () => {
  it("is empty, not broken, for a new gym", async () => {
    expect(await today()).toEqual({today: "2026-12-26", due: [], ending: [], ended: [], followUps: [], missing: [], birthdays: [],
      totals: {collectedToday: 0, collectedMonth: 0, due: 0, active: 0}});
  });

  it("puts members in by the days that count, and out a day later", async () => {
    const plan = await gym.plan({unit: "day", count: 1});
    const ends = (name, day) => gym.member({name, membership: {planId: plan.id, startsOn: day, price: 0, requestId: requestId()}});
    for (const [name, day] of [["+8", "2027-01-03"], ["+7", "2027-01-02"], ["0", "2026-12-26"], ["-1", "2026-12-25"], ["-60", "2026-10-27"], ["-61", "2026-10-26"]]) {
      await ends(name, day);
    }
    const {ending, ended, totals} = await today();
    expect(names(ending)).toEqual(["0", "+7"]);
    expect(names(ended)).toEqual(["-1", "-60"]);
    expect(totals.active).toBe(3);
    expect(ending[0]).toEqual({id: 3, name: "0", phone: expect.any(String), planName: "1 month", endsOn: "2026-12-26", daysLeft: 0, due: 0, status: "ending",
      lastVisit: null, birthDate: null, nextFollowUpOn: null, cameToday: false});
    gym.at("2026-12-26T18:30:00Z");
    expect(names((await today()).ended)).toEqual(["0", "-1"]);
  });

  it("does not call someone who has renewed already", async () => {
    const plan = await gym.plan({unit: "day", count: 10});
    const {id} = await gym.member({membership: {planId: plan.id, startsOn: "2026-12-20", price: 0, requestId: requestId()}});
    expect((await today()).ending).toHaveLength(1);
    await gym.staff.post(`/api/members/${id}/memberships`, {planId: plan.id, price: 0, requestId: requestId()});
    expect((await today()).ending).toHaveLength(0);
  });

  it("finds active members who came before but not for seven days", async () => {
    const plan = await gym.plan();
    const seen = async (name, day, membership = {planId: plan.id, startsOn: "2026-12-10", price: 0, requestId: requestId()}) => {
      const {id} = await gym.member({name, membership});
      if (day) await gym.db.query("insert into attendance values ($1, $2)", [id, day]);
    };
    await seen("7 days", "2026-12-19");
    await seen("6 days", "2026-12-20");
    await seen("Never", null);
    await seen("Ended", "2026-11-01", {planId: plan.id, startsOn: "2026-10-10", price: 0, requestId: requestId()});
    await seen("12 days", "2026-12-14");
    expect(names((await today()).missing)).toEqual(["7 days", "12 days"]);
  });

  it("shows dues, birthdays and follow-ups, but never archived or deleted people", async () => {
    const plan = await gym.plan();
    const everything = name => gym.member({name, birthDate: "1995-12-26",
      membership: {planId: plan.id, startsOn: "2026-12-01", price: 1000, requestId: requestId(), payment: {amount: 300, method: "cash", paidOn: "2026-11-30"}}});
    const asha = await everything("Asha");
    const archived = await everything("Archived");
    const deleted = await everything("Deleted");
    for (const {id} of [asha, archived, deleted]) {
      await gym.staff.post("/api/contacts", {memberId: id, kind: "call", outcome: "will_pay", nextFollowUpOn: "2026-12-26"});
    }
    await gym.staff.post(`/api/members/${archived.id}/archive`);
    await gym.owner.remove(`/api/members/${deleted.id}`);
    const answer = await today();
    for (const key of ["due", "birthdays", "ending", "followUps"]) expect(names(answer[key])).toEqual(["Asha"]);
    // Money taken last month counts in no total here, though it did come in.
    expect(answer.totals).toEqual({collectedToday: 0, collectedMonth: 0, due: 700, active: 1});
  });

  it("keeps a missed follow-up on the list until someone has called", async () => {
    const {id} = await gym.member({name: "Asha"});
    const lead = await gym.lead({name: "Ravi", nextFollowUpOn: "2026-12-27", interest: "3 months"});
    await gym.staff.post("/api/contacts", {memberId: id, kind: "call", outcome: "call_later", nextFollowUpOn: "2026-12-28"});
    expect((await today()).followUps).toEqual([]);
    gym.onDay("2026-12-30");
    const {followUps} = await today();
    expect(followUps).toMatchObject([
      {type: "lead", id: lead.id, name: "Ravi", interest: "3 months", nextFollowUpOn: "2026-12-27"},
      {type: "member", id, name: "Asha", status: "none"}
    ]);
    await gym.staff.post("/api/contacts", {memberId: id, kind: "call", outcome: "talked"});
    await gym.staff.post("/api/contacts", {leadId: lead.id, kind: "call", outcome: "not_interested"});
    expect((await today()).followUps).toEqual([]);
  });

  it("wishes 29 February people on the 28th when there is no 29th", async () => {
    await gym.member({name: "Leap", birthDate: "2000-02-29"});
    for (const [day, expected] of [["2027-02-28", ["Leap"]], ["2027-03-01", []], ["2028-02-28", []], ["2028-02-29", ["Leap"]]]) {
      gym.onDay(day);
      expect(names((await today()).birthdays)).toEqual(expected);
    }
  });

  it("stays quick with 3,000 members and 40,000 visits", async () => {
    await gym.plan();
    await gym.db.query("insert into members (name, phone, joined_on, birth_date) select 'M ' || n, (9000000000 + n)::text, '2026-01-01', date '1990-01-01' + n from generate_series(1, 3000) n");
    await gym.db.query(
      `insert into memberships (member_id, plan_id, plan_name, starts_on, ends_on, price, request_id, created_by)
       select m, 1, 'x', date '2026-10-01' + 31 * k, date '2026-10-31' + 31 * k + m % 40, 1000, 'big-' || m || '-' || k, 1
       from generate_series(1, 3000) m, generate_series(0, 2) k`);
    await gym.db.query(
      `insert into payments (receipt_no, member_id, amount, method, paid_on, request_id, created_by)
       select (m - 1) * 3 + k, m, 900 + 100 * (m % 2), 'cash', date '2026-12-01', 'big-' || m || '-' || k, 1 from generate_series(1, 3000) m, generate_series(1, 3) k`);
    await gym.db.query("insert into attendance select m, date '2026-12-26' - d - m % 20 from generate_series(1, 3000) m, generate_series(0, 13) d");
    await gym.db.query("analyze");
    // The best of three, because another program can hold up any single one.
    const best = async work => {
      const times = [];
      for (let i = 0; i < 3; i += 1) {
        const started = performance.now();
        await work();
        times.push(performance.now() - started);
      }
      return Math.min(...times);
    };
    const answer = await today();
    expect(answer.totals.due).toBe(1500 * 300);
    expect(answer.missing.length).toBeGreaterThan(100);
    expect(await best(today)).toBeLessThan(800);
    expect(await best(() => gym.staff.get("/api/members?q=M%2012&status=due"))).toBeLessThan(800);
  });
});

describe("enquiries", () => {
  it("adds, finds, changes and closes", async () => {
    const added = await gym.staff.post("/api/leads", {name: "Ravi", phone: "+91 98765 43210", source: "Instagram", interest: "Weight loss", nextFollowUpOn: "2026-12-28"});
    expect(added.body.lead).toEqual({id: 1, name: "Ravi", phone: "9876543210", source: "Instagram", interest: "Weight loss", notes: "", status: "open",
      nextFollowUpOn: "2026-12-28", memberId: null, version: 1, createdAt: expect.stringMatching(/Z$/), contacts: []});
    expect((await gym.staff.get("/api/leads/1")).body).toEqual(added.body);
    expect((await gym.staff.get("/api/leads?q=rav&status=open")).body).toMatchObject({total: 1, leads: [{name: "Ravi"}]});
    expect((await gym.staff.get("/api/leads?status=lost")).body).toEqual({total: 0, leads: []});
    expect((await gym.staff.get("/api/leads?status=x")).status).toBe(400);
    const closed = await gym.staff.patch("/api/leads/1", {version: 1, status: "lost"});
    expect(closed.body.lead).toMatchObject({status: "lost", nextFollowUpOn: null, version: 2});
    const old = await gym.staff.patch("/api/leads/1", {version: 1, name: "R"});
    expect(old.status).toBe(409);
    expect(old.body.current).toEqual(closed.body.lead);
    expect((await gym.staff.patch("/api/leads/1", {version: 2, status: "joined"})).body.fields).toHaveProperty("status");
    expect((await gym.staff.post("/api/leads", {name: "", phone: "1", nextFollowUpOn: "2026-12-01"})).body.fields)
      .toEqual({name: expect.any(String), phone: expect.any(String), nextFollowUpOn: expect.any(String)});
  });

  it("points out a number of a member or of another open enquiry", async () => {
    await gym.member({name: "Asha", phone: "9876543210"});
    expect((await gym.staff.post("/api/leads", {name: "A", phone: "9876543210"})).body).toMatchObject({error: "duplicate_phone", existing: {id: 1, name: "Asha", type: "member"}});
    const lead = await gym.lead({name: "Ravi", phone: "9876543211"});
    expect((await gym.staff.post("/api/leads", {name: "B", phone: "9876543211"})).body.existing).toEqual({id: lead.id, name: "Ravi", type: "lead"});
    expect((await gym.staff.post("/api/leads", {name: "B", phone: "9876543211", allowDuplicate: true})).status).toBe(200);
    await gym.staff.patch(`/api/leads/${lead.id}`, {version: 1, status: "lost"});
    expect((await gym.staff.patch(`/api/leads/${lead.id}`, {version: 2, notes: "x"})).status).toBe(200);
  });

  it("notes a call and replaces the next date every time", async () => {
    const {id} = await gym.lead({nextFollowUpOn: "2026-12-26"});
    const note = values => gym.staff.post("/api/contacts", {leadId: id, kind: "call", ...values});
    const first = (await note({outcome: "call_later", note: "In the evening", nextFollowUpOn: "2026-12-29"})).body.lead;
    expect(first).toMatchObject({nextFollowUpOn: "2026-12-29", version: 2, contacts: [
      {id: 1, kind: "call", outcome: "call_later", note: "In the evening", nextFollowUpOn: "2026-12-29", createdBy: "Desk", createdAt: "2026-12-26T04:30:00.000Z"}]});
    expect((await note({outcome: "no_answer"})).body.lead).toMatchObject({nextFollowUpOn: null, status: "open"});
    const lost = (await note({outcome: "not_interested", nextFollowUpOn: "2026-12-30"})).body.lead;
    expect(lost).toMatchObject({status: "lost", nextFollowUpOn: null});
    expect(lost.contacts.map(contact => contact.outcome)).toEqual(["not_interested", "no_answer", "call_later"]);
    expect((await note({outcome: "will_join", nextFollowUpOn: "2026-12-30"})).body.lead).toMatchObject({status: "open", nextFollowUpOn: "2026-12-30"});
  });

  it("wants one person and a known outcome for a contact", async () => {
    const lead = await gym.lead();
    const member = await gym.member();
    const contact = {kind: "call", outcome: "talked"};
    expect((await gym.staff.post("/api/contacts", contact)).status).toBe(400);
    expect((await gym.staff.post("/api/contacts", {...contact, leadId: lead.id, memberId: member.id})).status).toBe(400);
    expect((await gym.staff.post("/api/contacts", {...contact, leadId: 99})).status).toBe(404);
    expect((await gym.staff.post("/api/contacts", {...contact, memberId: 99})).status).toBe(404);
    expect((await gym.staff.post("/api/contacts", {memberId: member.id, kind: "sms", outcome: "ok", nextFollowUpOn: "2026-12-25"})).body.fields)
      .toEqual({kind: expect.any(String), outcome: expect.any(String), nextFollowUpOn: expect.any(String)});
    await gym.staff.post("/api/members", {name: "New", phone: "9811111111", leadId: lead.id});
    expect((await gym.staff.post("/api/contacts", {...contact, leadId: lead.id})).body.fields).toHaveProperty("leadId");
  });

  it("deletes an enquiry, and keeps the calls of someone who joined", async () => {
    const lead = await gym.lead();
    await gym.staff.post("/api/contacts", {leadId: lead.id, kind: "call", outcome: "talked"});
    const joined = await gym.lead();
    await gym.staff.post("/api/contacts", {leadId: joined.id, kind: "call", outcome: "will_join"});
    const member = await gym.member({leadId: joined.id});
    expect((await gym.owner.remove(`/api/leads/${lead.id}`)).body).toEqual({ok: true});
    expect((await gym.owner.remove(`/api/leads/${joined.id}`)).body).toEqual({ok: true});
    expect((await gym.staff.get("/api/leads")).body.total).toBe(0);
    expect((await gym.db.query("select outcome from contacts")).rows).toEqual([{outcome: "will_join"}]);
    expect((await gym.staff.get(`/api/members/${member.id}`)).body.member.contacts).toHaveLength(1);
  });
});

describe("the sample gym", () => {
  it("fills an empty database once, with something in every list", async () => {
    expect(await addSampleData(gym.db, "2026-12-26")).toBe(false);
    await gym.db.query("truncate users, sessions, members, plans, memberships, payments, leads, contacts, attendance restart identity");
    expect(await addSampleData(gym.db, "2026-12-26")).toBe(true);
    expect(await addSampleData(gym.db, "2026-12-26")).toBe(false);
    const login = await gym.nobody.post("/api/login", {username: "owner", password: "owner-pass-1"});
    const owner = gym.as(login.cookie.split(";")[0]);
    expect((await gym.nobody.post("/api/login", {username: "desk", password: "desk-pass-1"})).body.user.role).toBe("staff");
    const lists = (await owner.get("/api/today")).body;
    for (const key of ["due", "ending", "ended", "followUps", "missing", "birthdays"]) expect(lists[key].length).toBeGreaterThan(0);
    const {rows} = await gym.db.query("select phone from members union all select phone from leads");
    for (const {phone} of rows) expect(phone).toMatch(/^900000\d{4}$/);
    expect((await owner.get("/api/members?status=none")).body.total).toBe(2);
    expect((await owner.get("/api/members?status=archived")).body.total).toBe(2);
  });

  it("works from any day of the year", async () => {
    for (const day of ["2028-02-29", "2027-03-01", "2027-01-31", todayIn()]) {
      await gym.db.query("truncate users, sessions, members, plans, memberships, payments, leads, contacts, attendance restart identity");
      expect(await addSampleData(gym.db, day)).toBe(true);
    }
  });
});
