export class ApiError extends Error {
  constructor({status = 0, error = "unknown", message, ...rest}) {
    super(message);
    Object.assign(this, {status, code: error, ...rest});
  }
}

const OFFLINE = "Internet nahi chal raha. Likha hua yahin hai, net aate hi phir koshish karein.";
const BROKEN = "Server se jawab nahi aaya. Thodi der mein phir koshish karein.";
// A wrong password also answers 401; only the other calls mean the session has ended.
const LOGIN_CALLS = new Set(["/api/login", "/api/logout", "/api/setup", "/api/session"]);

let loginLost = () => {};
export const onLoginLost = handler => { loginLost = handler; };

let offline = false;
const listeners = new Set();
export const net = {
  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  offline: () => offline,
  set(value) {
    if (offline === value) return;
    offline = value;
    listeners.forEach(listener => listener());
  }
};

export async function call(method, path, body) {
  const options = {method, headers: {accept: "application/json"}, signal: AbortSignal.timeout(25000)};
  if (method !== "GET") {
    options.headers["content-type"] = "application/json";
    options.body = JSON.stringify(body ?? {});
  }
  let response;
  let data;
  try {
    response = await fetch(path, options);
    data = await response.json().catch(error => {
      if (error instanceof SyntaxError) return null;
      throw error;
    });
  } catch {
    net.set(true);
    throw new ApiError({error: "offline", message: OFFLINE});
  }
  net.set(false);
  if (response.ok && data) return data;
  const problem = new ApiError({message: BROKEN, ...data, status: response.status});
  if (response.status === 401 && !LOGIN_CALLS.has(path)) loginLost();
  throw problem;
}

export const post = (path, body) => call("POST", path, body);
export const patch = (path, body) => call("PATCH", path, body);
export const put = (path, body) => call("PUT", path, body);
export const remove = path => call("DELETE", path);

export function newRequestId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  // Plain http on the gym's own network has no randomUUID.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map(byte => byte.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}
