const HEADERS = {
  "cache-control": "no-store",
  "content-security-policy": "default-src 'none'; frame-ancestors 'none'",
  "cross-origin-resource-policy": "same-origin",
  "referrer-policy": "same-origin",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY"
};

const MAX_BODY = 64 * 1024;

/** An answer to the person, thrown from anywhere. Also rolls back the transaction it is thrown in. */
export class Refusal extends Error {
  constructor(status, error, message, extra = {}) {
    super(message);
    this.status = status;
    this.headers = extra.headers;
    const {headers, ...rest} = extra;
    this.body = {error, message, ...rest};
  }
}

export const invalid = (fields, message) => new Refusal(400, "invalid", message ?? Object.values(fields)[0], {fields});
export const notFound = message => new Refusal(404, "not_found", message);
export const conflict = (current, message = "Someone else has changed this record. Look at the new version, then save again.") =>
  new Refusal(409, "conflict", message, {current});
export const duplicatePhone = existing =>
  new Refusal(409, "duplicate_phone", `This number already belongs to ${existing.name}.`, {existing});

export function json(body, {status = 200, headers = {}, cookie} = {}) {
  const response = new Response(JSON.stringify(body), {
    status,
    headers: {...HEADERS, "content-type": "application/json; charset=utf-8", ...headers}
  });
  if (cookie) response.headers.append("set-cookie", cookie);
  return response;
}

export function file(text, name) {
  return new Response(text, {
    headers: {...HEADERS, "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${name}"`}
  });
}

/** Stops another website from saving anything through this person's login. */
export function checkOrigin(request, url) {
  const type = request.headers.get("content-type") ?? "";
  if (!/^application\/json\s*(;|$)/i.test(type)) throw new Refusal(400, "invalid", "Only JSON is accepted.");
  const origin = request.headers.get("origin");
  if (origin === null) return;
  let host = null;
  try {
    host = new URL(origin).host;
  } catch {
    // "null" and other odd origins are refused below.
  }
  if (!host || (host !== url.host && host !== request.headers.get("host"))) {
    throw new Refusal(403, "not_allowed", "This request came from another website.");
  }
}

export async function readBody(request) {
  const tooBig = () => new Refusal(400, "invalid", "That is too much data.");
  if (Number(request.headers.get("content-length")) > MAX_BODY) throw tooBig();
  const text = await request.text();
  if (text.length > MAX_BODY) throw tooBig();
  if (!text.trim()) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new Refusal(400, "invalid", "The data is not valid JSON.");
  }
}
