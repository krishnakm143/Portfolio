// @vitest-environment node
import {afterAll, beforeAll, beforeEach, describe, expect, it} from "vitest";
import {openGym, requestId} from "./server-kit.mjs";

let gym;
let plan;
let member;
beforeAll(async () => { gym = await openGym(); });
beforeEach(async () => {
  await gym.clean();
  plan = await gym.plan();
  member = await gym.member({name: "Asha", phone: "9876543210"});
});
afterAll(() => gym.db.close());

const sell = (values = {}, who = gym.staff) => who.post(`/api/members/${member.id}/memberships`, {planId: plan.id, requestId: requestId(), ...values});
const pay = (values = {}) => gym.staff.post(`/api/members/${member.id}/payments`, {amount: 500, method: "cash", requestId: requestId(), ...values});
const count = async table => (await gym.db.query(`select count(*) as n from ${table}`)).rows[0].n;

describe("memberships", () => {
  it("saves membership, payment and receipt together", async () => {
    const answer = await sell({startsOn: "2026-12-26", price: 1000, discount: 100, payment: {amount: 400, method: "upi", paidOn: "2026-12-25", note: "GPay"}});
    expect(answer.status).toBe(200);
    expect(answer.body.member).toMatchObject({due: 500, advance: 0, status: "active", planName: "1 month", endsOn: "2027-01-25", daysLeft: 30});
    expect(answer.body.member.memberships).toEqual([{
      id: 1, planId: plan.id, planName: "1 month", startsOn: "2026-12-26", endsOn: "2027-01-25", price: 1000, discount: 100, createdBy: "Desk",
      createdAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT[\d:.]+Z$/), cancelledAt: null, cancelReason: ""
    }]);
    expect(answer.body.payment).toEqual({
      id: 1, receiptNo: 1, memberId: member.id, memberName: "Asha", membershipId: 1, planName: "1 month", amount: 400, method: "upi", paidOn: "2026-12-25",
      note: "GPay", createdBy: "Desk", createdAt: expect.any(String), cancelledAt: null, cancelReason: ""
    });
    expect(answer.body.member.payments).toEqual([answer.body.payment]);
  });

  it("has no payment in the answer when none was made", async () => {
    const answer = await sell();
    expect(answer.body).not.toHaveProperty("payment");
    expect(answer.body.member.due).toBe(1000);
  });

  it.each([
    ["early", "2026-12-10", "2026-12-26", "2027-01-10", "2027-02-09"],
    ["on the last day", "2026-11-27", "2026-12-26", "2026-12-27", "2027-01-26"],
    ["late", "2026-10-01", "2026-12-26", "2026-12-26", "2027-01-25"]
  ])("renews %s from the right day", async (_, first, today, starts, ends) => {
    await sell({startsOn: first});
    gym.onDay(today);
    expect((await sell()).body.member.memberships[0]).toMatchObject({startsOn: starts, endsOn: ends});
  });

  it("ends in the last days of February when started on 31 January", async () => {
    gym.onDay("2027-01-31");
    expect((await sell({startsOn: "2027-01-31"})).body.member.endsOn).toBe("2027-02-28");
    // The renewal then runs the whole of March.
    expect((await sell()).body.member.memberships[0]).toMatchObject({startsOn: "2027-03-01", endsOn: "2027-03-31"});
    gym.onDay("2028-01-31");
    expect((await sell({startsOn: "2028-01-31"})).body.member.endsOn).toBe("2028-02-29");
  });

  it("saves one for a double tap and gives both the same answer", async () => {
    const values = {requestId: requestId(), startsOn: "2026-12-26", price: 1000, discount: 0, payment: {amount: 1000, method: "cash", paidOn: "2026-12-26", note: ""}};
    const answers = await Promise.all([sell(values), sell(values), sell(values)]);
    expect(answers.map(answer => answer.status)).toEqual([200, 200, 200]);
    expect(answers[1].body).toEqual(answers[0].body);
    expect(answers[2].body).toEqual(answers[0].body);
    expect([await count("memberships"), await count("payments")]).toEqual([1, 1]);
    // A retry still gets its answer when the member was archived meanwhile.
    await gym.staff.post(`/api/members/${member.id}/archive`);
    expect((await sell(values)).body.payment.receiptNo).toBe(1);
  });

  it("tells when the first try was saved with other content", async () => {
    const values = {requestId: requestId(), price: 1000};
    await sell(values);
    const answer = await sell({...values, price: 900});
    expect(answer.status).toBe(409);
    expect(answer.body).toMatchObject({error: "conflict", current: {price: 1000}, message: expect.stringContaining("₹1,000")});
    expect(await count("memberships")).toBe(1);
  });

  it("saves nothing when the payment cannot be saved, and leaves no gap in the receipts", async () => {
    const taken = requestId();
    await pay({requestId: taken, amount: 10});
    const other = await gym.member();
    const answer = await gym.staff.post(`/api/members/${other.id}/memberships`,
      {planId: plan.id, requestId: taken, payment: {amount: 700, method: "cash"}});
    expect(answer.status).toBe(400);
    expect([await count("memberships"), await count("payments")]).toEqual([0, 1]);
    expect((await pay()).body.payment.receiptNo).toBe(2);
  });

  it("refuses wrong money, plans and dates", async () => {
    const fields = async values => Object.keys((await sell(values)).body.fields ?? {});
    expect(await fields({price: 1000, discount: 1001})).toEqual(["discount"]);
    expect(await fields({price: -5})).toEqual(["price"]);
    expect(await fields({price: 10.5})).toEqual(["price"]);
    expect(await fields({planId: 99})).toEqual(["planId"]);
    expect(await fields({startsOn: "2026-13-01"})).toEqual(["startsOn"]);
    expect(await fields({startsOn: "2029-01-01"})).toEqual(["startsOn"]);
    expect(await fields({requestId: "x"})).toEqual(["requestId"]);
    expect(await fields({payment: {amount: 0, method: "cheque", paidOn: "2026-12-27"}})).toEqual(["payment.amount", "payment.method", "payment.paidOn"]);
    await gym.owner.patch(`/api/plans/${plan.id}`, {active: false});
    expect((await sell()).body.fields.planId).toContain("switched off");
    expect(await count("memberships")).toBe(0);
  });

  it("keeps the old name and price when the plan changes later", async () => {
    await sell();
    await gym.owner.patch(`/api/plans/${plan.id}`, {name: "New name", price: 5000});
    expect((await gym.staff.get(`/api/members/${member.id}`)).body.member).toMatchObject({planName: "1 month", due: 1000});
  });

  it("gives an archived member nothing until restored", async () => {
    await gym.staff.post(`/api/members/${member.id}/archive`);
    const answer = await sell();
    expect(answer.status).toBe(400);
    expect(answer.body.message).toMatch(/archive.*back/i);
    await gym.staff.post(`/api/members/${member.id}/restore`);
    expect((await sell()).status).toBe(200);
  });

  it("cancels with a reason and shows the money as advance", async () => {
    const sold = (await sell({payment: {amount: 600, method: "cash"}})).body.member.memberships[0];
    expect((await gym.staff.post(`/api/memberships/${sold.id}/cancel`, {reason: "x"})).status).toBe(403);
    expect((await gym.owner.post(`/api/memberships/${sold.id}/cancel`, {reason: "  "})).body.fields).toEqual({reason: "Enter a reason."});
    const answer = await gym.owner.post(`/api/memberships/${sold.id}/cancel`, {reason: "Wrong plan"});
    expect(answer.body.member).toMatchObject({due: 0, advance: 600, status: "none", planName: null, endsOn: null,
      memberships: [{cancelReason: "Wrong plan", cancelledAt: "2026-12-26T04:30:00.000Z"}], payments: [{amount: 600, cancelledAt: null}]});
    expect((await gym.owner.post(`/api/memberships/${sold.id}/cancel`, {reason: "Again"})).body).toEqual(answer.body);
    // The advance goes against the next membership.
    expect((await sell()).body.member).toMatchObject({due: 400, advance: 0});
  });
});

describe("payments", () => {
  it("takes part payments, then more than the due as advance", async () => {
    await sell();
    expect((await pay({amount: 400})).body.member).toMatchObject({due: 600, advance: 0});
    const answer = await pay({amount: 1000, paidOn: "2026-12-20", note: "Bhai ne diya"});
    expect(answer.body.member).toMatchObject({due: 0, advance: 400});
    expect(answer.body.payment).toMatchObject({receiptNo: 2, amount: 1000, paidOn: "2026-12-20", note: "Bhai ne diya", membershipId: null, planName: null});
  });

  it("saves one for a double tap, one after another or together", async () => {
    const values = {requestId: requestId(), amount: 500};
    const answers = await Promise.all([pay(values), pay(values)]);
    answers.push(await pay(values));
    expect(answers.map(answer => answer.status)).toEqual([200, 200, 200]);
    expect(new Set(answers.map(answer => answer.text)).size).toBe(1);
    expect(await count("payments")).toBe(1);
    const changed = await pay({...values, amount: 700});
    expect(changed.status).toBe(409);
    expect(changed.body).toMatchObject({error: "conflict", current: {amount: 500, receiptNo: 1}});
  });

  it("numbers receipts without gaps or twins when many come together", async () => {
    const others = await Promise.all([gym.member(), gym.member(), gym.member()]);
    const answers = await Promise.all([...others, ...others].map(({id}) =>
      gym.staff.post(`/api/members/${id}/payments`, {amount: 10, method: "upi", requestId: requestId()})));
    expect(answers.map(answer => answer.body.payment.receiptNo).sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("refuses wrong amounts, methods and dates", async () => {
    for (const [name, value] of [["amount", 0], ["amount", -5], ["amount", 1.5], ["amount", "500"], ["amount", 1e9], ["amount", null], ["method", "gold"],
      ["paidOn", "2026-12-27"], ["paidOn", "tomorrow"], ["requestId", undefined]]) {
      expect((await pay({[name]: value})).body.fields).toHaveProperty(name);
    }
    expect(await count("payments")).toBe(0);
  });

  it("cancels with a reason, never erases", async () => {
    await sell();
    const {payment} = (await pay({amount: 1000})).body;
    expect((await gym.staff.post(`/api/payments/${payment.id}/cancel`, {reason: "x"})).status).toBe(403);
    const answer = await gym.owner.post(`/api/payments/${payment.id}/cancel`, {reason: "Do baar likha"});
    expect(answer.body.member).toMatchObject({due: 1000, payments: [{id: payment.id, amount: 1000, cancelReason: "Do baar likha", cancelledAt: "2026-12-26T04:30:00.000Z"}]});
    expect((await gym.owner.post(`/api/payments/${payment.id}/cancel`, {reason: "More"})).body).toEqual(answer.body);
    expect((await gym.staff.get("/api/payments")).body).toMatchObject({total: 1, sum: 0, byMethod: {cash: 0}});
    expect((await gym.staff.get("/api/today")).body.totals).toMatchObject({collectedToday: 0, collectedMonth: 0, due: 1000});
  });

  it("lists by date and method with totals", async () => {
    await pay({amount: 100, method: "cash", paidOn: "2026-11-30"});
    await pay({amount: 200, method: "upi", paidOn: "2026-12-01"});
    await pay({amount: 300, method: "upi", paidOn: "2026-12-26"});
    const list = async query => (await gym.staff.get(`/api/payments?${query}`)).body;
    const all = await list("");
    expect(all).toMatchObject({total: 3, sum: 600, byMethod: {cash: 100, upi: 500, card: 0, bank: 0}});
    expect(all.payments.map(row => row.amount)).toEqual([300, 200, 100]);
    expect(all.payments[0]).toMatchObject({memberName: "Asha", receiptNo: 3, createdBy: "Desk"});
    expect(await list("from=2026-12-01&to=2026-12-25")).toMatchObject({total: 1, sum: 200});
    expect(await list("method=cash")).toMatchObject({total: 1, sum: 100});
    expect(await list("offset=50")).toMatchObject({payments: [], total: 3, sum: 600});
    expect((await list("from=tomorrow")).fields).toHaveProperty("from");
    expect((await list("method=gold")).fields).toHaveProperty("method");
    const file = await gym.owner.get("/api/payments.csv?from=2026-12-01");
    expect(file.text.split("\r\n")).toHaveLength(4);
    expect(file.text).toContain("3,2026-12-26,Asha,300,upi,,,Desk,,");
  });
});
