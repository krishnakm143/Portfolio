// @vitest-environment node
import {afterAll, beforeAll, beforeEach, describe, expect, it} from "vitest";
import {openGym, requestId} from "./server-kit.mjs";

let gym;
beforeAll(async () => { gym = await openGym(); });
beforeEach(() => gym.clean());
afterAll(() => gym.db.close());

describe("adding a member", () => {
  it("saves tidy values and gives the whole detail back", async () => {
    const answer = await gym.staff.post("/api/members", {
      name: "  Asha   Rane ", phone: "+91 98765-43210", gender: "female", birthDate: "1998-02-28", address: "Gali 2", notes: "Subah\nwali batch"
    });
    expect(answer.status).toBe(200);
    expect(answer.body).toEqual({member: {
      id: 1, name: "Asha Rane", phone: "9876543210", planName: null, endsOn: null, daysLeft: null, due: 0, status: "none", lastVisit: null,
      birthDate: "1998-02-28", nextFollowUpOn: null, cameToday: false, gender: "female", address: "Gali 2", notes: "Subah\nwali batch",
      joinedOn: "2026-12-26", version: 1, archivedAt: null, advance: 0, memberships: [], payments: [], contacts: [], visits: []
    }});
    expect((await gym.staff.get("/api/members/1")).body).toEqual(answer.body);
  });

  it("names every wrong field", async () => {
    const answer = await gym.staff.post("/api/members", {name: " ", phone: "12345", gender: "x", birthDate: "2027-01-01", joinedOn: "2026-02-30"});
    expect(answer.status).toBe(400);
    expect(Object.keys(answer.body.fields).sort()).toEqual(["birthDate", "gender", "joinedOn", "name", "phone"]);
  });

  it("points out a number that is already there, however it is typed", async () => {
    await gym.member({name: "Asha", phone: "9876543210"});
    const answer = await gym.staff.post("/api/members", {name: "Asha 2", phone: "098765 43210"});
    expect(answer.status).toBe(409);
    expect(answer.body).toMatchObject({error: "duplicate_phone", existing: {id: 1, name: "Asha"}});
    expect((await gym.staff.post("/api/members", {name: "Beti", phone: "98765 43210", allowDuplicate: true})).status).toBe(200);
  });

  it("notices the same person added on two phones at once", async () => {
    const send = () => gym.staff.post("/api/members", {name: "Asha", phone: "9876543210"});
    const statuses = (await Promise.all([send(), send(), send()])).map(answer => answer.status).sort();
    expect(statuses).toEqual([200, 409, 409]);
  });

  it("saves the first membership and payment with it, or nothing at all", async () => {
    const plan = await gym.plan();
    const membership = {planId: plan.id, startsOn: "2026-12-26", price: 1000, discount: 100, requestId: requestId(),
      payment: {amount: 500, method: "upi", paidOn: "2026-12-26", note: ""}};
    const wrong = await gym.staff.post("/api/members", {name: "Asha", phone: "9876543210", membership: {...membership, planId: 99}});
    expect(wrong.body.fields).toEqual({"membership.planId": "This plan was not found."});
    expect((await gym.staff.get("/api/members")).body.total).toBe(0);

    const [a, b] = await Promise.all([1, 2].map(() => gym.staff.post("/api/members", {name: "Asha", phone: "9876543210", membership})));
    expect([a.status, b.status]).toEqual([200, 200]);
    expect(a.body.member).toMatchObject({due: 400, status: "active", endsOn: "2027-01-25"});
    expect(a.body.payment).toMatchObject({receiptNo: 1, amount: 500});
    expect(b.body).toEqual(a.body);
    expect((await gym.staff.get("/api/members")).body.total).toBe(1);
  });

  it("turns an enquiry into a member and keeps what was said", async () => {
    const lead = await gym.lead({name: "Ravi", phone: "9876543210", nextFollowUpOn: "2026-12-28"});
    await gym.staff.post("/api/contacts", {leadId: lead.id, kind: "call", outcome: "will_join", note: "Coming tomorrow", nextFollowUpOn: "2026-12-27"});
    const send = () => gym.staff.post("/api/members", {name: "Ravi", phone: "9876543210", leadId: lead.id});
    const answer = await send();
    expect(answer.body.member.contacts).toMatchObject([{outcome: "will_join", note: "Coming tomorrow", createdBy: "Desk"}]);
    const memberId = answer.body.member.id;
    expect((await gym.staff.get(`/api/leads/${lead.id}`)).body.lead).toMatchObject({status: "joined", memberId, nextFollowUpOn: null, contacts: [{note: "Coming tomorrow"}]});
    expect((await send()).body.member.id).toBe(memberId);
    expect((await gym.staff.post("/api/members", {name: "Ravi", phone: "9876500000", leadId: lead.id})).body.error).toBe("conflict");
    expect((await gym.staff.post("/api/members", {name: "Ravi", phone: "9876500000", leadId: 99})).status).toBe(404);
    expect((await gym.staff.get("/api/members")).body.total).toBe(1);
  });
});

describe("changing a member", () => {
  it("changes only what was sent", async () => {
    const member = await gym.member({name: "Asha", address: "Gali 2", birthDate: "1998-01-01"});
    const answer = await gym.staff.patch(`/api/members/${member.id}`, {version: 1, name: "Asha Rane", birthDate: null, nextFollowUpOn: "2026-12-30"});
    expect(answer.body.member).toEqual({...member, name: "Asha Rane", birthDate: null, nextFollowUpOn: "2026-12-30", version: 2});
    const wrong = await gym.staff.patch(`/api/members/${member.id}`, {version: 2, name: "", nextFollowUpOn: "2026-12-25"});
    expect(Object.keys(wrong.body.fields).sort()).toEqual(["name", "nextFollowUpOn"]);
    expect((await gym.staff.patch(`/api/members/${member.id}`, {name: "X"})).body.fields).toHaveProperty("version");
  });

  it("tells the second of two people, with what is saved now", async () => {
    const {id} = await gym.member({name: "Asha"});
    const answers = await Promise.all([
      gym.staff.patch(`/api/members/${id}`, {version: 1, name: "Asha R"}),
      gym.owner.patch(`/api/members/${id}`, {version: 1, name: "Asha K"})
    ]);
    expect(answers.map(answer => answer.status).sort()).toEqual([200, 409]);
    const saved = (await gym.staff.get(`/api/members/${id}`)).body.member;
    const told = answers.find(answer => answer.status === 409).body;
    expect(told).toMatchObject({error: "conflict", current: saved});
    expect(saved.version).toBe(2);
  });

  it("takes the same change again after a lost reply", async () => {
    const {id} = await gym.member({name: "Asha"});
    const send = () => gym.staff.patch(`/api/members/${id}`, {version: 1, name: "Asha R"});
    const [first, again] = [await send(), await send()];
    expect(again.status).toBe(200);
    expect(again.body).toEqual(first.body);
  });

  it("checks a new number for duplicates, but not the person's own", async () => {
    const asha = await gym.member({name: "Asha", phone: "9876543210"});
    const ravi = await gym.member({name: "Ravi", phone: "9876543211"});
    const change = (values, version = 1) => gym.staff.patch(`/api/members/${ravi.id}`, {version, ...values});
    expect((await change({phone: "+91 98765 43210"})).body).toMatchObject({error: "duplicate_phone", existing: {id: asha.id, name: "Asha"}});
    expect((await change({phone: "98765 43211", name: "Ravi K"})).body.member.name).toBe("Ravi K");
    expect((await change({phone: "9876543210", allowDuplicate: true}, 2)).body.member.phone).toBe("9876543210");
  });
});

describe("archive, restore and delete", () => {
  it("archives and restores", async () => {
    const {id} = await gym.member();
    const archived = (await gym.staff.post(`/api/members/${id}/archive`)).body.member;
    expect(archived).toMatchObject({status: "archived", archivedAt: "2026-12-26T04:30:00.000Z"});
    expect((await gym.staff.get("/api/members")).body.total).toBe(0);
    expect((await gym.staff.get("/api/members?status=archived")).body.members[0].id).toBe(id);
    expect((await gym.staff.post(`/api/members/${id}/restore`)).body.member).toMatchObject({status: "none", archivedAt: null});
  });

  it("removes the person everywhere and keeps the totals", async () => {
    const plan = await gym.plan();
    const lead = await gym.lead({name: "Ghanshyam Lead", phone: "9876543210", notes: "Ghanshyam's brother"});
    await gym.staff.post("/api/contacts", {leadId: lead.id, kind: "call", outcome: "talked", note: "Ghanshyam bola"});
    const member = await gym.member({name: "Ghanshyam", phone: "9876543210", address: "Ghanshyam nagar", notes: "Ghanshyam", birthDate: "1990-12-26", leadId: lead.id,
      membership: {planId: plan.id, requestId: requestId(), payment: {amount: 600, method: "cash", note: "Ghanshyam ne diya"}}});
    await gym.staff.post("/api/contacts", {memberId: member.id, kind: "call", outcome: "talked", note: "Ghanshyam", nextFollowUpOn: "2026-12-26"});
    await gym.staff.post(`/api/members/${member.id}/attendance`);
    const extra = (await gym.staff.post(`/api/members/${member.id}/payments`, {amount: 50, method: "cash", requestId: requestId()})).body.payment;
    await gym.owner.post(`/api/payments/${extra.id}/cancel`, {reason: "Not Ghanshyam's"});

    expect((await gym.owner.remove(`/api/members/${member.id}`)).body).toEqual({ok: true});

    expect((await gym.staff.get(`/api/members/${member.id}`)).status).toBe(404);
    expect((await gym.owner.remove(`/api/members/${member.id}`)).status).toBe(404);
    expect((await gym.staff.post(`/api/members/${member.id}/payments`, {amount: 1, method: "cash", requestId: requestId()})).status).toBe(404);
    const payments = (await gym.staff.get("/api/payments")).body;
    expect(payments).toMatchObject({total: 2, sum: 600});
    expect(payments.payments.map(row => row.memberName)).toEqual(["Deleted member", "Deleted member"]);
    const today = (await gym.staff.get("/api/today")).body;
    expect(today.totals).toEqual({collectedToday: 600, collectedMonth: 600, due: 0, active: 0});
    for (const key of ["due", "ending", "ended", "followUps", "missing", "birthdays"]) expect(today[key]).toEqual([]);

    for (const table of ["members", "memberships", "payments", "leads", "contacts", "attendance"]) {
      const {rows} = await gym.db.query(`select * from ${table}`);
      expect(JSON.stringify(rows)).not.toMatch(/Ghanshyam|9876543210|1990-12-26/);
    }
    expect((await gym.db.query("select * from attendance")).rows).toEqual([]);
    expect((await gym.owner.get("/api/members.csv")).text).not.toContain("Deleted member");
    // The number is free again.
    expect((await gym.staff.post("/api/members", {name: "New", phone: "9876543210"})).status).toBe(200);
  });
});

describe("attendance", () => {
  it("marks today once and takes it back", async () => {
    const {id} = await gym.member();
    await gym.db.query("insert into attendance values ($1, '2026-12-20'), ($1, '2026-10-28'), ($1, '2026-10-27')", [id]);
    const [a, b] = await Promise.all([1, 2].map(() => gym.staff.post(`/api/members/${id}/attendance`)));
    expect(a.body).toEqual(b.body);
    expect(a.body.member).toMatchObject({cameToday: true, lastVisit: "2026-12-26", visits: ["2026-12-26", "2026-12-20", "2026-10-28"]});
    expect((await gym.staff.remove(`/api/members/${id}/attendance`)).body.member).toMatchObject({cameToday: false, lastVisit: "2026-12-20"});
  });

  it("uses the day in India around midnight", async () => {
    const {id} = await gym.member();
    gym.at("2026-12-26T18:29:59Z");
    expect((await gym.staff.post(`/api/members/${id}/attendance`)).body.member.visits).toEqual(["2026-12-26"]);
    gym.at("2026-12-26T18:30:00Z");
    expect((await gym.staff.get("/api/session")).body.today).toBe("2026-12-27");
    expect((await gym.staff.post(`/api/members/${id}/attendance`)).body.member.visits).toEqual(["2026-12-27", "2026-12-26"]);
  });
});

describe("the members list", () => {
  const search = async (q, extra = "") => (await gym.staff.get(`/api/members?q=${encodeURIComponent(q)}${extra}`)).body.members?.map(row => row.name);

  it("finds by name and number, and takes odd signs as plain text", async () => {
    await gym.member({name: "रोहन शिंदे", phone: "9876543210"});
    await gym.member({name: "Mary O'Brien", phone: "9812345678"});
    await gym.member({name: "50% Wala_Bhai \\ Co", phone: "9823456789"});
    await gym.member({name: "फ़रहान", phone: "9834567890"});
    expect(await search("रोहन")).toEqual(["रोहन शिंदे"]);
    expect(await search("o'br")).toEqual(["Mary O'Brien"]);
    expect(await search("%")).toEqual(["50% Wala_Bhai \\ Co"]);
    expect(await search("_")).toEqual(["50% Wala_Bhai \\ Co"]);
    expect(await search("\\")).toEqual(["50% Wala_Bhai \\ Co"]);
    expect(await search("'; drop table members; --")).toEqual([]);
    // The same letter typed as one sign or as two.
    expect(await search("\u095e\u0930")).toEqual(["फ़रहान"]);
    expect(await search("+91 98765-43210")).toEqual(["रोहन शिंदे"]);
    expect(await search("98765 4")).toEqual(["रोहन शिंदे"]);
    expect(await search("९८१२")).toEqual(["Mary O'Brien"]);
    expect(await search("\u0000")).toHaveLength(4);
    expect(await search("  ")).toHaveLength(4);
  });

  it("filters by state", async () => {
    const plan = await gym.plan({unit: "day", count: 10});
    const withEnd = async (name, startsOn, price = 0) => gym.member({name, membership: {planId: plan.id, startsOn, price, requestId: requestId()}});
    await withEnd("Active 8", "2026-12-25");
    await withEnd("Ending 7", "2026-12-24", 500);
    await withEnd("Ending 0", "2026-12-17");
    await withEnd("Ended 1", "2026-12-16");
    await gym.member({name: "None"});
    const gone = await withEnd("Archived", "2026-12-25", 900);
    await gym.staff.post(`/api/members/${gone.id}/archive`);
    expect(await search("", "&status=active")).toEqual(["Active 8", "Ending 0", "Ending 7"]);
    expect(await search("", "&status=ending")).toEqual(["Ending 0", "Ending 7"]);
    expect(await search("", "&status=ended")).toEqual(["Ended 1"]);
    expect(await search("", "&status=none")).toEqual(["None"]);
    expect(await search("", "&status=due")).toEqual(["Ending 7"]);
    expect(await search("", "&status=archived")).toEqual(["Archived"]);
    expect(await search("")).toHaveLength(5);
    expect(await search("ending", "&status=due")).toEqual(["Ending 7"]);
    expect((await gym.staff.get("/api/members?status=kuch")).body.fields).toHaveProperty("status");
    expect((await gym.staff.get("/api/members?offset=-1")).body.fields).toHaveProperty("offset");
  });

  it("gives 50 at a time with the full count", async () => {
    await gym.db.query(
      "insert into members (name, phone, joined_on) select 'M ' || lpad(n::text, 3, '0'), '9000000000', '2026-01-01' from generate_series(1, 120) n");
    const page = async offset => (await gym.staff.get(`/api/members?offset=${offset}`)).body;
    expect((await page(0)).members).toHaveLength(50);
    expect((await page(100)).members.map(row => row.name)).toEqual(Array.from({length: 20}, (_, i) => `M ${101 + i}`));
    expect(await page(200)).toEqual({members: [], total: 120});
    expect((await page(0)).total).toBe(120);
  });

  it("exports everyone who is not deleted, safely", async () => {
    await gym.member({name: "=HYPERLINK(1)", phone: "9876543210", notes: "a, \"b\""});
    const answer = await gym.owner.get("/api/members.csv");
    expect(answer.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(answer.headers.get("content-disposition")).toBe('attachment; filename="members-2026-12-26.csv"');
    expect(answer.text).toContain("'=HYPERLINK(1),9876543210,none");
    expect(answer.text).toContain('"a, ""b"""');
  });
});
