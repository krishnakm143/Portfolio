import {createHash} from "node:crypto";
import {getStore} from "@netlify/blobs";

const DAY = 86_400_000;
const INDIA = 5.5 * 3_600_000;
const ATTEMPTS_PER_USE = 3;
const TRIES = 12;

export const hash = text => createHash("sha256").update(text).digest("hex");

// The week runs Monday to Sunday in India, which has no daylight saving time.
export function weekOf(date) {
  const local = new Date(date.getTime() + INDIA);
  const monday = local.getTime() - ((local.getUTCDay() + 6) % 7) * DAY;
  const key = time => new Date(time).toISOString().slice(0, 10);
  return {start: key(monday), next: key(monday + 7 * DAY)};
}

// A store has get(key) -> {value, etag} or null, and set(key, value, etag) -> true when written.
// It writes only if the entry still has that etag, or does not exist when etag is null.
export function blobStore(options) {
  const store = getStore({name: "checkin-quota", consistency: "strong", ...options});
  return {
    async get(key) {
      const entry = await store.getWithMetadata(key, {type: "json"});
      if (!entry) return null;
      // Without an etag the next write would not be conditional.
      if (!entry.etag) throw new Error("Blob without etag");
      return {value: entry.data, etag: entry.etag};
    },
    async set(key, value, etag) {
      const {modified} = await store.setJSON(key, value, etag === null ? {onlyIfNew: true} : {onlyIfMatch: etag});
      return modified;
    }
  };
}

export function memoryStore() {
  const entries = new Map();
  return {
    async get(key) {
      const text = entries.get(key);
      return text === undefined ? null : {value: JSON.parse(text), etag: text};
    },
    async set(key, value, etag) {
      if ((entries.get(key) ?? null) !== etag) return false;
      entries.set(key, JSON.stringify(value));
      return true;
    }
  };
}

// Etags follow the content, so an old one could match again. `attempts` only grows, which rules that out.
async function change(store, key, next) {
  for (let i = 0; i < TRIES; i += 1) {
    const entry = await store.get(key);
    const value = next(entry?.value ?? {used: 0, attempts: 0});
    if (!value) return null;
    if (await store.set(key, value, entry?.etag ?? null)) return value;
    await new Promise(resolve => setTimeout(resolve, Math.random() * 20 * (i + 1)));
  }
  throw new Error("Counter is too busy");
}

// Takes one use before the AI is called. Null when none is left.
export async function reserve(store, key, limit) {
  const most = limit * ATTEMPTS_PER_USE;
  const taken = await change(store, key, ({used, attempts}) =>
    used < limit && attempts < most ? {used: used + 1, attempts: attempts + 1} : null);
  return taken && {left: Math.min(limit - taken.used, most - taken.attempts)};
}

// The attempt stays counted, so failing on purpose cannot run up the bill.
export const giveBack = (store, key) =>
  change(store, key, ({used, attempts}) => ({used: Math.max(0, used - 1), attempts}));
