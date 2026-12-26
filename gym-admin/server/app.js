import {todayIn} from "../shared/dates.js";
import {cameToday, undoToday} from "./attendance.js";
import {changePassword, login, logout, setup} from "./auth.js";
import {addContact} from "./contacts.js";
import {migrate} from "./db.js";
import {checkOrigin, json, notFound, readBody, Refusal} from "./http.js";
import {addLead, changeLead, deleteLead, listLeads, showLead} from "./leads.js";
import {addMember, archiveMember, changeMember, deleteMember, listMembers, membersFile, restoreMember, showMember} from "./members.js";
import {addMembership, cancelMembership} from "./memberships.js";
import {addPayment, cancelPayment, listPayments, paymentsFile} from "./payments.js";
import {addPlan, changePlan, listPlans} from "./plans.js";
import {sessionAnswer} from "./session-answer.js";
import {isSecure, readToken, userOf} from "./sessions.js";
import {saveSettings} from "./settings.js";
import {showToday} from "./today.js";
import {addUser, changeUser, listUsers} from "./users.js";

const ANYONE = "anyone";
const STAFF = "staff";
const OWNER = "owner";

const ROUTES = [
  ["GET", "/api/session", ANYONE, ctx => sessionAnswer(ctx)],
  ["POST", "/api/setup", ANYONE, setup],
  ["POST", "/api/login", ANYONE, login],
  ["POST", "/api/logout", ANYONE, logout],
  ["POST", "/api/password", STAFF, changePassword],
  ["GET", "/api/today", STAFF, showToday],
  ["GET", "/api/members", STAFF, listMembers],
  ["POST", "/api/members", STAFF, addMember],
  ["GET", "/api/members.csv", OWNER, membersFile],
  ["GET", "/api/members/:id", STAFF, showMember],
  ["PATCH", "/api/members/:id", STAFF, changeMember],
  ["DELETE", "/api/members/:id", OWNER, deleteMember],
  ["POST", "/api/members/:id/archive", STAFF, archiveMember],
  ["POST", "/api/members/:id/restore", STAFF, restoreMember],
  ["POST", "/api/members/:id/memberships", STAFF, addMembership],
  ["POST", "/api/members/:id/payments", STAFF, addPayment],
  ["POST", "/api/members/:id/attendance", STAFF, cameToday],
  ["DELETE", "/api/members/:id/attendance", STAFF, undoToday],
  ["POST", "/api/memberships/:id/cancel", OWNER, cancelMembership],
  ["GET", "/api/payments", STAFF, listPayments],
  ["GET", "/api/payments.csv", OWNER, paymentsFile],
  ["POST", "/api/payments/:id/cancel", OWNER, cancelPayment],
  ["GET", "/api/plans", STAFF, listPlans],
  ["POST", "/api/plans", OWNER, addPlan],
  ["PATCH", "/api/plans/:id", OWNER, changePlan],
  ["GET", "/api/leads", STAFF, listLeads],
  ["POST", "/api/leads", STAFF, addLead],
  ["GET", "/api/leads/:id", STAFF, showLead],
  ["PATCH", "/api/leads/:id", STAFF, changeLead],
  ["DELETE", "/api/leads/:id", OWNER, deleteLead],
  ["POST", "/api/contacts", STAFF, addContact],
  ["PUT", "/api/settings", OWNER, saveSettings],
  ["GET", "/api/users", OWNER, listUsers],
  ["POST", "/api/users", OWNER, addUser],
  ["PATCH", "/api/users/:id", OWNER, changeUser]
].map(([method, path, access, run]) => ({
  method, access, run, path,
  pattern: new RegExp(`^${path.replaceAll(".", "\\.").replace(":id", "(?<id>\\d{1,9})")}$`)
}));

function routeFor(method, pathname) {
  for (const route of ROUTES) {
    const match = route.method === method && route.pattern.exec(pathname);
    if (match) return {...route, params: match.groups?.id ? {id: Number(match.groups.id)} : {}};
  }
  throw notFound("Yeh page nahi mila.");
}

const NO_DATABASE = "Database abhi taiyaar nahi hai. Thodi der mein phir koshish karein.";
const UNREACHABLE = /^(ECONN|ENOTFOUND|ETIMEDOUT|EAI_AGAIN|EHOSTUNREACH|ENETUNREACH|EPIPE|08|28|3D000|53|57P)/;
const LOST = /^(timeout expired|timeout exceeded when trying to connect|Connection terminated)/;
const unreachable = error => UNREACHABLE.test(error.code ?? "") || LOST.test(error.message ?? "") ||
  (error.errors?.some(unreachable) ?? false);

// A database error's message can hold a name or a phone number, so only its code and the place in our code are written down.
function report(error, place) {
  const stack = String(error.stack ?? "").split("\n").filter(line => /^\s+at /.test(line)).slice(0, 8).join("\n");
  console.error(`${place}: ${error.name ?? "Error"} ${error.code ?? ""} ${error.constraint ?? ""}\n${stack}`);
}

function usableZone(tz) {
  try {
    todayIn(tz);
    return tz;
  } catch {
    console.error("GYM_TZ is not a known time zone. Using Asia/Kolkata.");
    return "Asia/Kolkata";
  }
}

/** The whole API as one function from Request to Response. `ip` is the caller's address, for the login slow-down. */
export function createApp({db, env = {}, now = () => new Date()}) {
  const zone = usableZone(env.GYM_TZ || "Asia/Kolkata");
  let ready = null;

  async function answer(request, ip) {
    const url = new URL(request.url);
    const route = routeFor(request.method, url.pathname);
    const writes = request.method !== "GET";
    if (writes) checkOrigin(request, url);
    if (!db) throw new Refusal(503, "not_ready", NO_DATABASE);
    // A failed start is tried again by the next request instead of failing until the process ends.
    ready ??= migrate(db).catch(error => {
      ready = null;
      throw error;
    });
    await ready;

    const time = new Date(now());
    const secure = isSecure(url);
    const token = readToken(request, secure);
    const user = await userOf(db, token, time);
    if (route.access !== ANYONE && !user) throw new Refusal(401, "login", "Pehle login karein.");
    if (route.access === OWNER && user.role !== "owner") throw new Refusal(403, "not_allowed", "Yeh sirf owner kar sakta hai.");
    const ctx = {
      db, env, ip, secure, token, user,
      now: time,
      today: todayIn(zone, time),
      params: route.params,
      query: url.searchParams,
      body: writes ? await readBody(request) : null,
      cookie: null
    };
    const result = await route.run(ctx);
    return result instanceof Response ? result : json(result, {cookie: ctx.cookie});
  }

  return async function app(request, {ip = null} = {}) {
    try {
      return await answer(request, ip);
    } catch (error) {
      if (error instanceof Refusal) return json(error.body, {status: error.status, headers: error.headers});
      // The same new thing saved by two requests at one moment: the database kept only the first.
      if (error.code === "23505") return json({error: "conflict", message: "Yeh pehle hi save ho chuka hai. Page phir se kholein."}, {status: 409});
      report(error, `${request.method} ${new URL(request.url).pathname.replace(/\d+/g, ":id")}`);
      if (unreachable(error)) return json({error: "not_ready", message: NO_DATABASE}, {status: 503});
      return json({error: "server", message: "Kuch gadbad ho gayi. Thodi der mein phir koshish karein."}, {status: 500});
    }
  };
}
