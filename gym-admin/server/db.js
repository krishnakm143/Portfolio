import pg from "pg";
import migrations from "./migrations/index.js";

// Both drivers would turn dates into Date objects and big sums into text or BigInt.
export const parsers = {
  20: Number,
  1082: day => day,
  1184: isoTime,
  1700: Number
};

/** "2026-12-26 06:52:00.12+00" or JSON's "2026-12-26T06:52:00.12+00:00" -> "2026-12-26T06:52:00.120Z" */
export function isoTime(text) {
  if (!text) return null;
  return new Date(text.replace(" ", "T").replace(/([+-]\d\d)$/, "$1:00")).toISOString();
}

/**
 * Asks for TLS with a checked certificate, also when the address says "require", "no-verify" or nothing.
 * Only this computer, or an address that says sslmode=disable, goes without.
 */
export function withCheckedTls(address) {
  let url;
  try {
    url = new URL(address);
  } catch {
    throw new Error("Database address is not a valid URL");
  }
  const host = url.searchParams.get("host") ?? url.hostname;
  const local = ["", "localhost", "127.0.0.1", "[::1]"].includes(host) || host.startsWith("/");
  const mode = url.searchParams.getAll("sslmode").at(-1);
  if (mode === "disable" || (local && !mode)) return address;
  url.searchParams.delete("uselibpqcompat");
  url.searchParams.delete("ssl");
  url.searchParams.set("sslmode", "verify-full");
  return url.toString();
}

export function pgDb(address) {
  const pool = new pg.Pool({
    connectionString: withCheckedTls(address),
    // One function instance answers few requests at a time, and many instances share the database's limit.
    max: 3,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 8_000,
    allowExitOnIdle: true,
    types: {getTypeParser: (oid, format) => parsers[oid] ?? pg.types.getTypeParser(oid, format)}
  });
  // The database closing an idle connection must not end the process.
  pool.on("error", error => console.error("Idle database connection lost", error.code ?? ""));
  return {
    query: (text, params) => pool.query(text, params),
    async tx(work) {
      const client = await pool.connect();
      let broken;
      try {
        await client.query("begin");
        const result = await work({query: (text, params) => client.query(text, params)});
        await client.query("commit");
        return result;
      } catch (error) {
        await client.query("rollback").catch(problem => { broken = problem; });
        throw error;
      } finally {
        client.release(broken);
      }
    },
    close: () => pool.end()
  };
}

/** The class is passed in, so that the function bundle never holds PGlite. No folder means in memory. */
export async function pgliteDb(PGlite, folder) {
  const lite = await PGlite.create({...(folder && {dataDir: folder}), parsers});
  return {
    query: (text, params) => lite.query(text, params),
    tx: work => lite.transaction(tx => work({query: (text, params) => tx.query(text, params)})),
    close: () => lite.close()
  };
}

/** Held until the transaction ends. */
export const lock = (q, name) => q.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [name]);

export async function migrate(db, list = migrations) {
  await db.tx(async q => {
    await lock(q, "migrations");
    await q.query("create table if not exists migrations (id integer primary key, applied_at timestamptz not null default now())");
    const {rows} = await q.query("select id from migrations");
    const done = new Set(rows.map(row => row.id));
    for (const {id, sql} of list) {
      if (done.has(id)) continue;
      // One statement at a time, because PGlite's query() takes only one.
      for (const statement of sql.split(/;\s*(?:\n|$)/)) {
        if (statement.trim()) await q.query(statement);
      }
      await q.query("insert into migrations (id) values ($1)", [id]);
    }
  });
}
