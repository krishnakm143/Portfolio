import {PGlite} from "@electric-sql/pglite";
import {createApp} from "../server/app.js";
import {migrate, pgDb, pgliteDb} from "../server/db.js";
import {digest} from "../server/passwords.js";

// Set GYM_TEST_PG to a Postgres address to run the same tests there, for example postgres://postgres@localhost:5432/postgres
const server = process.env.GYM_TEST_PG;

async function openDb() {
  if (!server) return pgliteDb(PGlite);
  const name = `gym_test_${process.pid}_${Math.random().toString(36).slice(2, 8)}`;
  const admin = pgDb(server);
  await admin.query(`create database ${name}`);
  await admin.close();
  const address = new URL(server);
  address.pathname = `/${name}`;
  return pgDb(address.toString());
}

export const TODAY = "2026-12-26";

/** One migrated database for a test file. `clean()` empties it between tests, which is much quicker than a new one. */
export async function openGym({env = {SETUP_KEY: "test-setup-key"}} = {}) {
  const db = await openDb();
  await migrate(db);
  let time = new Date(`${TODAY}T10:00:00+05:30`);
  const app = createApp({db, env, now: () => time});

  const gym = {
    db,
    app,
    at(text) { time = new Date(text); },
    onDay(day) { time = new Date(`${day}T10:00:00+05:30`); },
    get time() { return time; },

    async clean() {
      gym.onDay(TODAY);
      await db.query(
        `truncate users, sessions, login_attempts, plans, members, memberships, payments, leads, contacts, attendance restart identity`);
      await db.query("update settings set gym_name = 'Test Gym', gym_phone = '', upi_id = '', upi_name = '', templates = '{}'");
      gym.owner = await gym.person("Owner", "owner", "owner");
      gym.staff = await gym.person("Desk", "desk", "staff");
      gym.nobody = gym.as(null);
    },

    /** A login with a session, without the slow password work. */
    async person(name, username, role) {
      const {rows: [{id}]} = await db.query(
        "insert into users (name, username, password_hash, role) values ($1, $2, 'none', $3) returning id", [name, username, role]);
      const token = `token-of-${username}`;
      await db.query("insert into sessions (token_hash, user_id, expires_at) values ($1, $2, $3::timestamptz)",
        [digest(token), id, "2030-01-01T00:00:00Z"]);
      return Object.assign(gym.as(`gym=${token}`), {id});
    },

    as(cookie) {
      const call = async (method, path, body, {headers = {}, origin = "http://localhost", ip = "10.0.0.1"} = {}) => {
        const writes = method !== "GET";
        const response = await app(new Request(origin + path, {
          method,
          headers: {...(cookie && {cookie}), ...(writes && {"content-type": "application/json"}), ...headers},
          body: writes ? (typeof body === "string" ? body : JSON.stringify(body ?? {})) : undefined
        }), {ip});
        const text = await response.text();
        const json = response.headers.get("content-type").startsWith("application/json");
        return {status: response.status, headers: response.headers, cookie: response.headers.get("set-cookie"), text, ...(json && {body: JSON.parse(text)})};
      };
      return {
        call,
        get: (path, options) => call("GET", path, undefined, options),
        post: (path, body, options) => call("POST", path, body, options),
        patch: (path, body, options) => call("PATCH", path, body, options),
        put: (path, body, options) => call("PUT", path, body, options),
        remove: (path, options) => call("DELETE", path, undefined, options)
      };
    },

    async plan(values = {}) {
      return (await gym.owner.post("/api/plans", {name: "1 mahina", unit: "month", count: 1, price: 1000, ...values})).body.plan;
    },

    async member(values = {}) {
      phones += 1;
      const answer = await gym.staff.post("/api/members", {name: `Member ${phones}`, phone: String(9000000000 + phones), ...values});
      if (answer.status !== 200) throw new Error(answer.text);
      return answer.body.member;
    },

    async lead(values = {}) {
      phones += 1;
      const answer = await gym.staff.post("/api/leads", {name: `Lead ${phones}`, phone: String(9000000000 + phones), ...values});
      if (answer.status !== 200) throw new Error(answer.text);
      return answer.body.lead;
    }
  };
  return gym;
}

let phones = 100;
let requests = 0;
export const requestId = () => `request-${String(requests += 1).padStart(6, "0")}`;
