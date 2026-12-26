// @vitest-environment jsdom
import {fireEvent, render, screen, waitFor, within} from "@testing-library/react";
import {beforeEach, describe, expect, it, vi} from "vitest";
import {App} from "../src/App.jsx";
import {forgetAll} from "../src/data/store.js";
import {callList} from "../src/logic/callList.js";
import {readRupees} from "../src/logic/input.js";
import {bill, checkMembership, membershipBody, startValues} from "../src/logic/membership.js";
import {messageText} from "../src/logic/message.js";

const TODAY = "2026-12-26";
const row = changes => ({
  id: 1, name: "Asha Test", phone: "9000000001", planName: "1 mahina", endsOn: "2027-01-10", daysLeft: 15, due: 0, status: "active",
  lastVisit: null, birthDate: null, nextFollowUpOn: null, cameToday: false, ...changes
});
const lists = changes => ({
  today: TODAY, due: [], ending: [], ended: [], followUps: [], missing: [], birthdays: [],
  totals: {collectedToday: 0, collectedMonth: 0, due: 0, active: 1}, ...changes
});
const detail = changes => ({
  ...row(), gender: null, address: "", notes: "", joinedOn: "2026-11-11", version: 3, archivedAt: null, advance: 0,
  memberships: [], payments: [], contacts: [], visits: [], ...changes
});
const payment = {id: 7, receiptNo: 12, amount: 1200, method: "cash", paidOn: TODAY, note: "", membershipId: null, cancelledAt: null};
const session = (role = "owner") => ({
  user: {id: 1, name: "Test", username: "test", role}, needsSetup: false, today: TODAY,
  gym: {name: "Test Gym", phone: "", upiId: "", upiName: "", templates: {}}
});

let calls;
function serve(routes) {
  calls = [];
  vi.stubGlobal("fetch", vi.fn(async (path, {method, body}) => {
    const sent = body && JSON.parse(body);
    calls.push({method, path, body: sent});
    const answer = routes[`${method} ${path}`];
    if (!answer) throw new Error(`No answer for ${method} ${path}`);
    const [status, data] = await (typeof answer === "function" ? answer(sent) : [200, answer]);
    return new Response(JSON.stringify(data), {status});
  }));
}
const sentTo = (method, path) => calls.filter(call => call.method === method && call.path === path);

beforeEach(() => {
  forgetAll();
  sessionStorage.clear();
  history.replaceState(null, "", "/");
});

describe("Aaj ki list", () => {
  it("shows one person once, under the most urgent section", () => {
    const asha = row({due: 500, status: "ending", daysLeft: 3});
    const list = callList(lists({due: [asha], ending: [asha], birthdays: [asha]}));
    expect(list.count).toBe(1);
    expect(list.sections).toHaveLength(1);
    expect(list.sections[0].key).toBe("due");
    expect(list.sections[0].people[0].reasons).toEqual(["due", "ending", "birthdays"]);
  });

  it("does not mix up a member and an enquiry with the same number", () => {
    const list = callList(lists({due: [row({due: 500})], followUps: [{type: "lead", id: 1, name: "Enquiry", nextFollowUpOn: TODAY}]}));
    expect(list.count).toBe(2);
  });

  it("puts someone with a later call date aside, except on a birthday", () => {
    const later = row({due: 500, nextFollowUpOn: "2026-12-29"});
    expect(callList(lists({due: [later]}))).toMatchObject({count: 0, later: [{key: "member-1"}]});
    expect(callList(lists({due: [later], birthdays: [later]}))).toMatchObject({count: 1, later: []});
  });
});

describe("Hisaab", () => {
  const plan = {id: 4, price: 2700};
  it("reads rupees as people type them", () => {
    expect(readRupees("₹1,20,000")).toBe(120000);
    expect(readRupees("Rs. 500")).toBe(500);
    expect(readRupees("५००")).toBe(500);
    expect(readRupees("12.50")).toBe(null);
    expect(readRupees("")).toBe(null);
  });

  it("counts the old due, the discount and the part payment", () => {
    const values = {...startValues(TODAY), planId: "4", discount: "200", pay: "part", amount: "1,000"};
    const sums = bill(values, plan, {due: 300, advance: 0});
    expect(sums).toMatchObject({total: 2800, paid: 1000, left: 1800});
    expect(membershipBody(values, plan, sums, "r-1")).toMatchObject({price: 2700, discount: 200, payment: {amount: 1000, method: "cash"}});
  });

  it("asks whether money came in, unless an advance covers it", () => {
    const values = {...startValues(TODAY), planId: "4"};
    expect(checkMembership(values, plan, bill(values, plan), TODAY).pay).toBeTruthy();
    const covered = bill(values, plan, {due: 0, advance: 3000});
    expect(checkMembership(values, plan, covered, TODAY).pay).toBeUndefined();
    expect(covered.left).toBe(-300);
    expect(membershipBody(values, plan, covered, "r-1").payment).toBeUndefined();
  });
});

it("leaves the UPI line out of a message when the gym has no UPI ID", () => {
  const text = messageText({row: row({due: 1200}), gym: session().gym, today: TODAY, kind: "due"});
  expect(text).toContain("₹1,200");
  expect(text).not.toContain("UPI");
});

describe("Payment", () => {
  const due = row({due: 1200});
  const open = async routes => {
    serve({"GET /api/session": session(), "GET /api/today": lists({due: [due]}), ...routes});
    render(<App />);
    fireEvent.click(await screen.findByRole("button", {name: "Payment Asha Test"}));
    return screen.getByRole("dialog", {name: "Asha Test ka payment"});
  };

  it("records a double tap once and shows the receipt", async () => {
    const dialog = await open({"POST /api/members/1/payments": {member: detail(), payment}});
    const save = within(dialog).getByRole("button", {name: "₹1,200 save karein"});
    fireEvent.click(save);
    fireEvent.click(save);
    expect(await screen.findByText("Payment save ho gaya")).toBeTruthy();
    expect(sentTo("POST", "/api/members/1/payments")).toHaveLength(1);
    expect(screen.getByRole("link", {name: /WhatsApp par bhejein/}).href).toContain("wa.me/919000000001");
  });

  it("keeps the typed text after a failed save and repeats it with the same request ID", async () => {
    let tries = 0;
    const dialog = await open({
      "POST /api/members/1/payments": () => {
        tries += 1;
        if (tries === 1) throw new TypeError("network");
        return [200, {member: detail(), payment}];
      }
    });
    fireEvent.change(within(dialog).getByLabelText("Kitne rupaye mile"), {target: {value: "700"}});
    fireEvent.click(within(dialog).getByRole("button", {name: "₹700 save karein"}));
    await within(dialog).findByText(/Internet nahi chal raha/);
    expect(within(dialog).getByLabelText("Kitne rupaye mile").value).toBe("700");
    fireEvent.click(within(dialog).getByRole("button", {name: "₹700 save karein"}));
    await screen.findByText("Payment save ho gaya");
    const [first, second] = sentTo("POST", "/api/members/1/payments");
    expect(first.body.requestId).toBeTruthy();
    expect(second.body).toEqual(first.body);
  });

  it("asks for the login on top of the form and lets the save be repeated", async () => {
    let inside = false;
    const dialog = await open({
      "POST /api/members/1/payments": () => (inside ? [200, {member: detail(), payment}] : [401, {error: "login", message: "Pehle login karein."}]),
      "POST /api/login": () => { inside = true; return [200, session()]; }
    });
    fireEvent.change(within(dialog).getByLabelText("Kitne rupaye mile"), {target: {value: "800"}});
    fireEvent.click(within(dialog).getByRole("button", {name: "₹800 save karein"}));
    const login = await screen.findByRole("dialog", {name: "Phir se login karein"});
    fireEvent.change(within(login).getByLabelText("Password"), {target: {value: "test-pass-1"}});
    fireEvent.click(within(login).getByRole("button", {name: "Login karein"}));
    await waitFor(() => expect(screen.queryByRole("dialog", {name: "Phir se login karein"})).toBe(null));
    expect(within(dialog).getByLabelText("Kitne rupaye mile").value).toBe("800");
    fireEvent.click(within(dialog).getByRole("button", {name: "₹800 save karein"}));
    expect(await screen.findByText("Payment save ho gaya")).toBeTruthy();
  });

  it("does not throw typed text away on Escape", async () => {
    const dialog = await open({});
    fireEvent.change(within(dialog).getByLabelText("Kitne rupaye mile"), {target: {value: "5"}});
    fireEvent.keyDown(dialog, {key: "Escape"});
    expect(within(dialog).getByText("Jo likha hai woh save nahi hua.")).toBeTruthy();
    expect(within(dialog).getByLabelText("Kitne rupaye mile").value).toBe("5");
  });
});

describe("Member", () => {
  it("shows what the other person saved and sends only the own change again", async () => {
    history.replaceState(null, "", "/members/1/edit");
    serve({
      "GET /api/session": session(),
      "GET /api/members/1": {member: detail()},
      "PATCH /api/members/1": body => (body.version === 3
        ? [409, {error: "conflict", message: "Badal gaya.", current: detail({version: 4, phone: "9000000009"})}]
        : [200, {member: detail({version: 5, name: body.name})}])
    });
    render(<App />);
    fireEvent.change(await screen.findByLabelText("Naam"), {target: {value: "Asha Naya"}});
    fireEvent.click(screen.getByRole("button", {name: "Details save karein"}));
    expect(await screen.findByText("90000 00009")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", {name: "Mera save karein"}));
    await waitFor(() => expect(sentTo("PATCH", "/api/members/1")).toHaveLength(2));
    expect(sentTo("PATCH", "/api/members/1")[1].body).toEqual({name: "Asha Naya", version: 4});
  });

  it("offers cancel and delete to the owner only", async () => {
    for (const [role, count] of [["owner", 2], ["staff", 0]]) {
      forgetAll();
      history.replaceState(null, "", "/members/1");
      serve({"GET /api/session": session(role), "GET /api/members/1": {member: detail({payments: [payment]})}});
      const {unmount} = render(<App />);
      await screen.findByRole("heading", {name: "Payments"});
      expect(screen.queryAllByRole("button", {name: /cancel karein|delete karein/})).toHaveLength(count);
      unmount();
    }
  });
});
