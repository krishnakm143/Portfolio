import {digest, newToken} from "./passwords.js";

const DAYS = 30;
const LOCAL = new Set(["localhost", "127.0.0.1", "[::1]"]);

export const isSecure = url => !(url.protocol === "http:" && LOCAL.has(url.hostname));

// The __Host- prefix makes the browser refuse this cookie from any other host or from plain http.
const cookieName = secure => (secure ? "__Host-gym" : "gym");

function cookie(secure, value, maxAge) {
  const parts = [`${cookieName(secure)}=${value}`, "Path=/", "HttpOnly", "SameSite=Strict", `Max-Age=${maxAge}`];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

export function readToken(request, secure) {
  const start = `${cookieName(secure)}=`;
  const found = (request.headers.get("cookie") ?? "").split(";").map(part => part.trim()).find(part => part.startsWith(start));
  return found?.slice(start.length) || null;
}

export async function userOf(db, token, now) {
  if (!token) return null;
  const {rows} = await db.query(
    `select u.id, u.name, u.username, u.role from sessions s join users u on u.id = s.user_id
     where s.token_hash = $1 and s.expires_at > $2::timestamptz and u.active`,
    [digest(token), now.toISOString()]
  );
  return rows[0] ?? null;
}

/**
 * Starts a session and sets its cookie. With `knownHash` it starts only while that is still the active user's password,
 * so a login cannot slip in while the owner switches it off.
 */
export async function startSession(ctx, q, userId, knownHash = null) {
  const token = newToken();
  const expires = new Date(ctx.now.getTime() + DAYS * 86_400_000);
  const {rows} = await q.query(
    `insert into sessions (token_hash, user_id, expires_at)
     select $1, id, $3::timestamptz from users
     where id = $2 and active and ($4::text is null or password_hash = $4) returning user_id`,
    [digest(token), userId, expires.toISOString(), knownHash]
  );
  if (!rows.length) return false;
  ctx.cookie = cookie(ctx.secure, token, DAYS * 86_400);
  return true;
}

export async function endSession(ctx) {
  if (ctx.token) await ctx.db.query("delete from sessions where token_hash = $1", [digest(ctx.token)]);
  ctx.cookie = cookie(ctx.secure, "", 0);
}

export const endSessionsOf = (q, userId, exceptToken = null) =>
  q.query("delete from sessions where user_id = $1 and token_hash is distinct from $2", [userId, exceptToken && digest(exceptToken)]);
