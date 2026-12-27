// @vitest-environment node
import {scryptSync} from "node:crypto";
import {afterAll, beforeAll, beforeEach, describe, expect, it, vi} from "vitest";
import {createApp} from "../server/app.js";
import {csv} from "../server/csv.js";
import {migrate, withCheckedTls} from "../server/db.js";
import {hashPassword} from "../server/passwords.js";
import {openGym} from "./server-kit.mjs";

let gym;
beforeAll(async () => { gym = await openGym(); });
beforeEach(() => gym.clean());
afterAll(() => gym.db.close());

const cookieOf = answer => answer.cookie.split(";")[0];
const PASSWORD = "right-password-1";
// The cost is written in the hash itself, so most tests can use a cheap one.
const QUICK = `scrypt$16$8$1$c2FsdA==$${scryptSync(PASSWORD, "salt", 32, {N: 16, r: 8, p: 1}).toString("base64")}`;
const withPassword = (id, hash = QUICK) => gym.db.query("update users set password_hash = $2 where id = $1", [id, hash]);

describe("every route", () => {
  const STAFF = [
    ["POST", "/api/password"], ["GET", "/api/today"], ["GET", "/api/members"], ["POST", "/api/members"], ["GET", "/api/members/1"],
    ["PATCH", "/api/members/1"], ["POST", "/api/members/1/archive"], ["POST", "/api/members/1/restore"], ["POST", "/api/members/1/memberships"],
    ["POST", "/api/members/1/payments"], ["POST", "/api/members/1/attendance"], ["DELETE", "/api/members/1/attendance"], ["GET", "/api/payments"],
    ["GET", "/api/plans"], ["GET", "/api/leads"], ["POST", "/api/leads"], ["GET", "/api/leads/1"], ["PATCH", "/api/leads/1"], ["POST", "/api/contacts"]
  ];
  const OWNER = [
    ["DELETE", "/api/members/1"], ["POST", "/api/memberships/1/cancel"], ["POST", "/api/payments/1/cancel"], ["GET", "/api/payments.csv"],
    ["GET", "/api/members.csv"], ["POST", "/api/plans"], ["PATCH", "/api/plans/1"], ["DELETE", "/api/leads/1"], ["PUT", "/api/settings"],
    ["GET", "/api/users"], ["POST", "/api/users"], ["PATCH", "/api/users/1"]
  ];

  it.each([...STAFF, ...OWNER])("%s %s needs a login", async (method, path) => {
    const answer = await gym.nobody.call(method, path);
    expect(answer.status).toBe(401);
    expect(answer.body.error).toBe("login");
  });

  it.each(OWNER)("%s %s is for the owner only", async (method, path) => {
    const answer = await gym.staff.call(method, path);
    expect(answer.status).toBe(403);
    expect(answer.body.error).toBe("not_allowed");
  });

  it.each([["POST", "/api/members"], ["PATCH", "/api/members/1"], ["POST", "/api/leads"], ["POST", "/api/contacts"], ["POST", "/api/members/1/payments"],
    ["POST", "/api/members/1/memberships"], ["POST", "/api/plans"], ["POST", "/api/users"], ["POST", "/api/payments/1/cancel"],
    ["POST", "/api/memberships/1/cancel"], ["POST", "/api/password"]])("%s %s names what is missing", async (method, path) => {
    const answer = await gym.owner.call(method, path, {});
    expect(answer.status).toBe(400);
    expect(answer.body.error).toBe("invalid");
    const texts = Object.values(answer.body.fields);
    expect(texts.length).toBeGreaterThan(0);
    // No English default from the validation library slips through.
    for (const text of texts) expect(text).not.toMatch(/invalid|expected|required|too small/i);
  });

  it.each([["GET", "/api/members/999"], ["PATCH", "/api/members/999", {version: 1}], ["DELETE", "/api/members/999"], ["POST", "/api/members/999/archive"],
    ["POST", "/api/members/999/attendance"], ["POST", "/api/memberships/999/cancel", {reason: "x"}], ["POST", "/api/payments/999/cancel", {reason: "x"}],
    ["GET", "/api/leads/999"], ["PATCH", "/api/leads/999", {version: 1}], ["DELETE", "/api/leads/999"], ["PATCH", "/api/plans/999", {name: "x"}],
    ["PATCH", "/api/users/999", {name: "x"}], ["GET", "/api/something-else"], ["POST", "/api/today"], ["GET", "/api/members/abc"], ["GET", "/api/members/99999999999"]
  ])("%s %s is not found", async (method, path, body) => {
    const answer = await gym.owner.call(method, path, body);
    expect(answer.status).toBe(404);
    expect(answer.body).toMatchObject({error: "not_found", message: expect.any(String)});
  });
});

describe("safety of requests", () => {
  it("answers with no-store and the security headers, also for errors and files", async () => {
    for (const answer of [await gym.nobody.get("/api/session"), await gym.nobody.get("/api/today"), await gym.owner.get("/api/members.csv")]) {
      expect(answer.headers.get("cache-control")).toBe("no-store");
      expect(answer.headers.get("x-content-type-options")).toBe("nosniff");
      expect(answer.headers.get("x-frame-options")).toBe("DENY");
      expect(answer.headers.get("content-security-policy")).toContain("default-src 'none'");
    }
  });

  it("takes JSON only", async () => {
    for (const type of ["text/plain", "application/x-www-form-urlencoded", "text/plain; application/json", ""]) {
      const answer = await gym.staff.post("/api/logout", "{}", {headers: {"content-type": type}});
      expect(answer.status).toBe(400);
    }
    expect((await gym.staff.post("/api/members", "{oops")).status).toBe(400);
    expect((await gym.staff.post("/api/members", "[]")).status).toBe(400);
    expect((await gym.staff.post("/api/members", {name: "x".repeat(70000)})).status).toBe(400);
  });

  it("refuses writes from another website", async () => {
    for (const origin of ["https://evil.example", "null", "http://localhost.evil.example", "http://localhost:9999"]) {
      expect((await gym.owner.post("/api/plans", {}, {headers: {origin}})).status).toBe(403);
    }
    expect((await gym.owner.post("/api/plans", {}, {headers: {origin: "http://localhost"}})).status).toBe(400);
  });

  it("says 503 without a database, and keeps personal data out of the log when one fails", async () => {
    const without = createApp({db: null});
    const answer = await without(new Request("https://gym.example/api/session"));
    expect(answer.status).toBe(503);
    expect((await answer.json()).error).toBe("not_ready");

    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    let failing = true;
    const flaky = createApp({db: {
      query: (...args) => gym.db.query(...args),
      tx: work => (failing ? Promise.reject(Object.assign(new Error("connect to Asha 9876543210"), {code: "ECONNREFUSED"})) : gym.db.tx(work))
    }});
    expect((await flaky(new Request("http://localhost/api/session"))).status).toBe(503);
    failing = false;
    expect((await flaky(new Request("http://localhost/api/session"))).status).toBe(200);
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/Asha|9876543210/);
    log.mockRestore();
  });
});

describe("setup", () => {
  const first = {setupKey: "test-setup-key", gymName: "Shakti Gym", name: "Malik", username: " Malik ", password: PASSWORD};

  it("makes the first owner once", async () => {
    await gym.db.query("delete from users");
    expect((await gym.nobody.get("/api/session")).body).toEqual({user: null, needsSetup: true, gym: null, today: "2026-12-26"});
    expect((await gym.nobody.post("/api/setup", {...first, setupKey: "wrong"})).body.fields).toHaveProperty("setupKey");
    expect((await gym.nobody.post("/api/setup", {...first, password: "short"})).body.fields).toHaveProperty("password");

    const [a, b] = await Promise.all([gym.nobody.post("/api/setup", first), gym.nobody.post("/api/setup", {...first, username: "doosra"})]);
    expect([a.status, b.status].sort()).toEqual([200, 403]);
    const won = a.status === 200 ? a : b;
    expect(won.body).toMatchObject({user: {name: "Malik", role: "owner"}, needsSetup: false, gym: {name: "Shakti Gym"}});
    expect((await gym.as(cookieOf(won)).get("/api/session")).body.user.name).toBe("Malik");
    expect((await gym.nobody.post("/api/setup", first)).status).toBe(403);
  });

  it("does not work without a key on the server", async () => {
    await gym.db.query("delete from users");
    const app = createApp({db: gym.db, env: {}});
    const answer = await app(new Request("http://localhost/api/setup", {
      method: "POST", headers: {"content-type": "application/json"}, body: JSON.stringify({...first, setupKey: "undefined"})
    }));
    expect(answer.status).toBe(503);
  });
});

describe("login", () => {
  beforeEach(() => withPassword(gym.staff.id));
  const typed = {username: " DESK ", password: PASSWORD};

  it("starts a session in a safe cookie", async () => {
    const answer = await gym.nobody.post("/api/login", typed);
    expect(answer.status).toBe(200);
    expect(answer.body).toMatchObject({user: {id: gym.staff.id, name: "Desk", username: "desk", role: "staff"}, needsSetup: false, gym: {name: "Test Gym"}});
    expect(answer.cookie).toMatch(/^gym=[\w-]{43}; Path=\/; HttpOnly; SameSite=Strict; Max-Age=2592000$/);
    const {rows} = await gym.db.query("select token_hash from sessions where user_id = $1", [gym.staff.id]);
    expect(rows.map(row => row.token_hash)).not.toContain(cookieOf(answer).slice(4));

    const live = await gym.nobody.post("/api/login", typed, {origin: "https://gym.example"});
    expect(live.cookie).toMatch(/^__Host-gym=.*; Secure$/);
    expect((await gym.as(cookieOf(live)).get("/api/today", {origin: "https://gym.example"})).status).toBe(200);
  });

  it("gives one answer for a wrong password, an unknown name and a switched off login", async () => {
    const wrong = await gym.nobody.post("/api/login", {...typed, password: "wrong"});
    const unknown = await gym.nobody.post("/api/login", {...typed, username: "nobody-here"});
    await gym.db.query("update users set active = false where id = $1", [gym.staff.id]);
    const off = await gym.nobody.post("/api/login", typed);
    for (const answer of [wrong, unknown, off]) {
      expect(answer.status).toBe(401);
      expect(answer.body).toEqual(wrong.body);
      expect(answer.cookie).toBeNull();
    }
    expect((await gym.nobody.post("/api/login", {})).body.fields).toEqual({username: "Enter your username.", password: "Enter your password."});
  });

  it("does the same password work for an unknown username", async () => {
    await withPassword(gym.staff.id, await hashPassword(PASSWORD));
    const time = async username => {
      const start = performance.now();
      await gym.nobody.post("/api/login", {username, password: "wrong"}, {ip: null});
      return performance.now() - start;
    };
    const known = Math.min(await time("desk"), await time("desk"));
    const unknown = Math.min(await time("koi-a"), await time("koi-b"));
    expect(unknown).toBeGreaterThan(known * 0.5);
  });

  it("slows down after five wrong tries for one username, also when all come at once", async () => {
    const answers = await Promise.all(Array.from({length: 8}, (_, i) =>
      gym.nobody.post("/api/login", {...typed, password: "wrong"}, {ip: `10.0.1.${i}`})));
    expect(answers.filter(answer => answer.status === 401)).toHaveLength(5);
    const slowed = answers.find(answer => answer.status === 429);
    expect(slowed.body).toMatchObject({error: "slow_down", message: expect.stringContaining("15 minute")});
    expect(Number(slowed.headers.get("retry-after"))).toBe(900);
    expect((await gym.nobody.post("/api/login", typed, {ip: "10.0.2.1"})).status).toBe(429);
    gym.at("2026-12-26T10:15:01+05:30");
    expect((await gym.nobody.post("/api/login", typed, {ip: "10.0.2.1"})).status).toBe(200);
  });

  it("slows down one address that tries many usernames", async () => {
    const guess = i => gym.nobody.post("/api/login", {username: `name-${i}`, password: "wrong"});
    await Promise.all(Array.from({length: 19}, (_, i) => guess(i)));
    // Still open for the others behind the same address.
    expect((await guess(19)).status).toBe(401);
    expect((await gym.nobody.post("/api/login", typed)).status).toBe(429);
    expect((await gym.nobody.post("/api/login", typed, {ip: "10.0.0.2"})).status).toBe(200);
  });

  it("forgets the wrong tries after a right one", async () => {
    for (let round = 0; round < 2; round += 1) {
      for (let i = 0; i < 4; i += 1) expect((await gym.nobody.post("/api/login", {...typed, password: "wrong"})).status).toBe(401);
      expect((await gym.nobody.post("/api/login", typed)).status).toBe(200);
    }
  });

  it("ends at logout and after 30 days", async () => {
    const one = gym.as(cookieOf(await gym.nobody.post("/api/login", typed)));
    const two = gym.as(cookieOf(await gym.nobody.post("/api/login", typed)));
    const out = await one.post("/api/logout");
    expect(out.body.user).toBeNull();
    expect(out.cookie).toContain("Max-Age=0");
    expect((await one.get("/api/today")).status).toBe(401);
    expect((await two.get("/api/today")).status).toBe(200);
    gym.at("2027-01-25T09:59:59+05:30");
    expect((await two.get("/api/today")).status).toBe(200);
    gym.at("2027-01-25T10:00:00+05:30");
    expect((await two.get("/api/today")).status).toBe(401);
    expect((await two.get("/api/session")).body.user).toBeNull();
  });

  it("changes the password and ends every other session", async () => {
    expect((await gym.staff.post("/api/password", {current: "wrong", next: "new-password"})).body.fields).toHaveProperty("current");
    expect((await gym.staff.post("/api/password", {current: PASSWORD, next: "abc"})).body.fields).toHaveProperty("next");
    const answer = await gym.staff.post("/api/password", {current: PASSWORD, next: "new-password"});
    expect(answer.body.user.username).toBe("desk");
    expect((await gym.staff.get("/api/today")).status).toBe(401);
    expect((await gym.as(cookieOf(answer)).get("/api/today")).status).toBe(200);
    expect((await gym.nobody.post("/api/login", typed)).status).toBe(401);
    expect((await gym.nobody.post("/api/login", {...typed, password: "new-password"})).status).toBe(200);
  });
});

describe("logins", () => {
  it("adds, lists and changes them without ever showing a password", async () => {
    const added = await gym.owner.post("/api/users", {name: "New Desk", username: "New.Desk", password: PASSWORD, role: "staff"});
    expect(added.body.user).toEqual({id: expect.any(Number), name: "New Desk", username: "new.desk", role: "staff", active: true});
    expect((await gym.owner.get("/api/users")).body.users.map(user => user.username).sort()).toEqual(["desk", "new.desk", "owner"]);
    expect((await gym.owner.get("/api/users")).text).not.toMatch(/scrypt|password/);
    const changed = await gym.owner.patch(`/api/users/${added.body.user.id}`, {name: "Meena"});
    expect(changed.body.user).toMatchObject({name: "Meena", username: "new.desk"});
  });

  it("refuses a taken or odd username", async () => {
    const same = await gym.owner.post("/api/users", {name: "X", username: "DESK", password: PASSWORD, role: "staff"});
    expect(same.body.fields).toEqual({username: "This username is already taken."});
    expect((await gym.owner.patch(`/api/users/${gym.staff.id}`, {username: "owner"})).body.fields).toHaveProperty("username");
    expect((await gym.owner.post("/api/users", {name: "X", username: "a b", password: "1", role: "boss"})).body.fields)
      .toMatchObject({username: expect.any(String), password: expect.any(String), role: expect.any(String)});
  });

  it("ends the sessions of a login that is switched off or gets a new password", async () => {
    await gym.owner.patch(`/api/users/${gym.staff.id}`, {active: false});
    expect((await gym.staff.get("/api/today")).status).toBe(401);
    await gym.owner.patch(`/api/users/${gym.staff.id}`, {active: true});
    expect((await gym.staff.get("/api/today")).status).toBe(401);

    const other = await gym.person("Doosra", "doosra", "staff");
    await gym.owner.patch(`/api/users/${other.id}`, {password: PASSWORD});
    expect((await other.get("/api/today")).status).toBe(401);
    await gym.owner.patch(`/api/users/${gym.owner.id}`, {password: PASSWORD});
    expect((await gym.owner.get("/api/today")).status).toBe(200);
  });

  it("keeps the last active owner, also when two owners switch each other off at once", async () => {
    expect((await gym.owner.patch(`/api/users/${gym.owner.id}`, {active: false})).body.fields).toHaveProperty("active");
    expect((await gym.owner.patch(`/api/users/${gym.owner.id}`, {role: "staff"})).body.fields).toHaveProperty("role");
    const second = await gym.person("Doosra", "doosra", "owner");
    const answers = await Promise.all([
      gym.owner.patch(`/api/users/${second.id}`, {active: false}),
      second.patch(`/api/users/${gym.owner.id}`, {role: "staff"})
    ]);
    expect(answers.filter(answer => answer.status === 200)).toHaveLength(1);
    const {rows} = await gym.db.query("select count(*) as n from users where role = 'owner' and active");
    expect(rows[0].n).toBe(1);
  });
});

describe("plans and settings", () => {
  it("adds, changes and switches off plans", async () => {
    const {body: {plan}} = await gym.owner.post("/api/plans", {name: "  3   months ", unit: "month", count: 3, price: 2700});
    expect(plan).toEqual({id: 1, name: "3 months", unit: "month", count: 3, price: 2700, active: true});
    expect((await gym.owner.patch("/api/plans/1", {active: false})).body.plan).toEqual({...plan, active: false});
    expect((await gym.staff.get("/api/plans")).body.plans).toEqual([{...plan, active: false}]);
    for (const wrong of [{price: 99.5}, {price: -1}, {price: "2700"}, {count: 0}, {unit: "week"}, {name: " "}, {active: "yes"}]) {
      expect((await gym.owner.patch("/api/plans/1", wrong)).body.fields).toHaveProperty(Object.keys(wrong)[0]);
    }
  });

  it("saves settings and goes back to the built-in message when one is emptied", async () => {
    const saved = await gym.owner.put("/api/settings", {
      gymName: "Shakti", gymPhone: "+91 98765 43210", upiId: "shakti@bank", upiName: "Shakti Gym", templates: {due: "Bhai {due} de do", lead: ""}
    });
    expect(saved.status).toBe(200);
    expect(saved.body.gym).toMatchObject({name: "Shakti", phone: "9876543210", upiId: "shakti@bank", upiName: "Shakti Gym"});
    expect(saved.body.gym.templates.due).toBe("Bhai {due} de do");
    expect(saved.body.gym.templates.lead).toContain("{gym}");
    const again = await gym.owner.put("/api/settings", {templates: {due: ""}});
    expect(again.body.gym.name).toBe("Shakti");
    expect(again.body.gym.templates.due).toContain("is due");
    expect((await gym.owner.put("/api/settings", {gymName: "", upiId: "bina at", gymPhone: "abc"})).body.fields)
      .toEqual({gymName: "Enter the gym's name.", upiId: expect.any(String), gymPhone: expect.any(String)});
    expect((await gym.staff.get("/api/session")).body.gym.name).toBe("Shakti");
  });
});

describe("below the API", () => {
  it("runs each migration once, also when several instances start together", async () => {
    const list = [{id: 900, sql: "create table once (id integer);\ninsert into once values (1);\n"}];
    await Promise.all([migrate(gym.db, list), migrate(gym.db, list), migrate(gym.db, list)]);
    expect((await gym.db.query("select count(*) as n from once")).rows[0].n).toBe(1);
  });

  it("rolls back everything when a step fails", async () => {
    await expect(gym.db.tx(async q => {
      await q.query("insert into plans (name, unit, count, price) values ('x', 'month', 1, 1)");
      throw new Error("ruk");
    })).rejects.toThrow("ruk");
    expect((await gym.db.query("select id from plans")).rows).toEqual([]);
  });

  it("checks the database's certificate whatever the address says", () => {
    const mode = address => new URL(withCheckedTls(address)).searchParams.get("sslmode");
    expect(mode("postgres://u:p@db.example/gym")).toBe("verify-full");
    expect(mode("postgres://u:p@db.example/gym?sslmode=require")).toBe("verify-full");
    expect(mode("postgres://u:p@db.example/gym?sslmode=no-verify")).toBe("verify-full");
    expect(new URL(withCheckedTls("postgres://u:p@db.example/gym?uselibpqcompat=true&sslmode=require")).searchParams.has("uselibpqcompat")).toBe(false);
    expect(mode("postgres://u:p@db.example/gym?sslmode=disable")).toBe("disable");
    expect(mode("postgres://u:p@localhost/gym")).toBeNull();
  });

  it("makes risky CSV cells harmless", () => {
    const text = csv([["=1+1", "+91", "-5", "@x", " =1", "a,b", 'say "hi"', "do\nline", -5, null, "Asha"]]);
    expect(text).toBe(`\ufeff'=1+1,'+91,'-5,'@x,' =1,"a,b","say ""hi""","do\nline",-5,,Asha\r\n`);
  });
});
