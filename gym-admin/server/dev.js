import {join} from "node:path";
import {Readable} from "node:stream";
import {loadEnv} from "vite";

// Vite restarts the plugin when a server file changes. Two PGlite instances on one folder would damage it, so the open one is kept.
const databases = (globalThis.gymDevDatabases ??= new Map());

async function openPglite(folder) {
  if (!databases.has(folder)) {
    databases.set(folder, (async () => {
      const [{PGlite}, {pgliteDb}] = await Promise.all([import("@electric-sql/pglite"), import("./db.js")]);
      return pgliteDb(PGlite, folder);
    })());
  }
  try {
    return await databases.get(folder);
  } catch (error) {
    databases.delete(folder);
    throw error;
  }
}

async function start(config) {
  const env = loadEnv(config.mode, config.envDir || config.root, "");
  const {createApp} = await import("./app.js");
  const address = env.DATABASE_URL || env.NETLIFY_DB_URL;
  if (address) {
    const {pgDb} = await import("./db.js");
    // No made-up setup key and no sample logins here: this may be the gym's real database.
    return createApp({db: pgDb(address), env});
  }
  const db = await openPglite(env.GYM_DB === "memory" ? null : join(config.root, ".data"));
  if (env.GYM_SAMPLE === "1") {
    const [{addSampleData}, {migrate}, {todayIn}] = await Promise.all([import("./sample.js"), import("./db.js"), import("../shared/dates.js")]);
    await migrate(db);
    await addSampleData(db, todayIn(env.GYM_TZ || undefined));
  }
  return createApp({db, env: {...env, SETUP_KEY: env.SETUP_KEY || "setup-key"}});
}

async function pass(app, req, res) {
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (!name.startsWith(":")) headers.set(name, Array.isArray(value) ? value.join(", ") : value);
  }
  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  const request = new Request(`${req.socket.encrypted ? "https" : "http"}://${req.headers.host ?? "localhost"}${req.originalUrl ?? req.url}`, {
    method: req.method,
    headers,
    ...(hasBody && {body: Readable.toWeb(req), duplex: "half"})
  });
  const response = await app(request, {ip: req.socket.remoteAddress});
  res.statusCode = response.status;
  for (const [name, value] of response.headers) {
    if (name !== "set-cookie") res.setHeader(name, value);
  }
  const cookies = response.headers.getSetCookie();
  if (cookies.length) res.setHeader("set-cookie", cookies);
  res.end(Buffer.from(await response.arrayBuffer()));
}

/** Serves /api/* inside `vite` and `vite preview`, with the same app that runs on Netlify. */
export function gymApi() {
  let config;
  let app = null;
  const serve = server => {
    server.middlewares.use(async (req, res, next) => {
      if (!(req.originalUrl ?? req.url).startsWith("/api/")) return next();
      try {
        app ??= start(config).catch(error => {
          app = null;
          throw error;
        });
        await pass(await app, req, res);
      } catch (error) {
        next(error);
      }
    });
  };
  return {
    name: "gym-api",
    configResolved(resolved) { config = resolved; },
    configureServer: serve,
    configurePreviewServer: serve
  };
}
