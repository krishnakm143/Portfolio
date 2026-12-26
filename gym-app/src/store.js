import {useEffect, useState, useSyncExternalStore} from "react";
import {dayKey} from "./logic/dates.js";

const KEY = "next-rep";

export const EMPTY = {
  version: 1,
  profile: null,
  plan: null,
  nextDay: 0,
  active: null,
  sessions: [],
  weights: [],
  food: {},
  calories: {kcal: 0, setOn: null, history: []},
  checkins: [],
  tuning: {on: true, checkedOn: null, log: []},
  settings: {accessCode: "", consentOn: null}
};

const listeners = new Set();
let saveFailed = false;
let state = read();

function read() {
  let text = null;
  try {
    text = localStorage.getItem(KEY);
    return text ? {...EMPTY, ...JSON.parse(text)} : EMPTY;
  } catch {
    // Keep unreadable data aside instead of overwriting it.
    try {
      if (text) localStorage.setItem(`${KEY}-unreadable`, text);
    } catch { /* storage is blocked */ }
    return EMPTY;
  }
}

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getState() {
  return state;
}

export function update(change) {
  state = typeof change === "function" ? change(state) : change;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    saveFailed = false;
  } catch {
    saveFailed = true;
  }
  emit();
}

export function useStore() {
  return useSyncExternalStore(subscribe, getState);
}

export function useSaveFailed() {
  return useSyncExternalStore(subscribe, () => saveFailed);
}

// A second tab or the installed app may be open on the same data.
globalThis.addEventListener?.("storage", event => {
  if (event.key !== KEY && event.key !== null) return;
  state = read();
  emit();
});

export function newId() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

// The app often stays open overnight, so the day has to move on by itself.
export function useToday() {
  const [today, setToday] = useState(() => dayKey(new Date()));
  useEffect(() => {
    const check = () => setToday(dayKey(new Date()));
    const timer = setInterval(check, 30_000);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);
  return today;
}
