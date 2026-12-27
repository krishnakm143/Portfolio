import {useCallback, useEffect, useRef, useSyncExternalStore} from "react";
import {call, net} from "./api.js";

// Answers stay here so that going back shows the same list at once, then checks for news.
const entries = new Map();
const listeners = new Set();
const EMPTY = {data: null, error: null, loading: true};
let round = 0;

function set(path, next) {
  entries.set(path, next);
  listeners.forEach(listener => listener());
}

const subscribe = listener => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

async function load(path) {
  const started = round;
  const before = entries.get(path) ?? EMPTY;
  set(path, {...before, loading: true, started});
  try {
    const data = await call("GET", path);
    if (started !== round) return;
    set(path, {data, error: null, loading: false, at: Date.now()});
  } catch (error) {
    if (started !== round) return;
    set(path, {data: entries.get(path)?.data ?? null, error, loading: false});
  }
}

const mounted = new Map();

// Called after every save: whatever is on screen is asked for again, the rest on its next visit.
export function refresh() {
  round += 1;
  for (const [path, entry] of entries) {
    if (mounted.has(path)) load(path);
    else entries.set(path, {...entry, at: 0, loading: false});
  }
}

export function keep(path, data) {
  set(path, {data, error: null, loading: false, at: Date.now()});
}

export function forgetAll() {
  round += 1;
  entries.clear();
  listeners.forEach(listener => listener());
}

export function useData(path) {
  const entry = useSyncExternalStore(subscribe, () => (path ? entries.get(path) : null) ?? EMPTY);
  useEffect(() => {
    if (!path) return undefined;
    mounted.set(path, (mounted.get(path) ?? 0) + 1);
    const known = entries.get(path);
    if (!known || known.started !== round || !known.loading) {
      if (!known?.at || Date.now() - known.at > 3000) load(path);
    }
    return () => {
      const left = mounted.get(path) - 1;
      if (left) mounted.set(path, left);
      else mounted.delete(path);
    };
  }, [path]);
  const reload = useCallback(() => { if (path) load(path); }, [path]);
  return {...entry, reload};
}

// While the next search is on its way, the last list stays.
export function useLastData(path) {
  const entry = useData(path);
  const last = useRef(null);
  useEffect(() => { if (entry.data) last.current = entry.data; }, [entry.data]);
  return {...entry, data: entry.data ?? (entry.error ? null : last.current), old: !entry.data};
}

let hiddenAt = 0;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) hiddenAt = Date.now();
  else if (hiddenAt && Date.now() - hiddenAt > 30000) refresh();
});
window.addEventListener("online", refresh);
window.addEventListener("offline", () => net.set(true));
// The "online" event says nothing when only the server was out of reach, so keep asking.
setInterval(() => { if (net.offline() && !document.hidden) refresh(); }, 20000);
