import {useSyncExternalStore} from "react";
import {morph} from "./ui/morph.js";

// The screen is in the address after #/, so the back button of the phone works.
const read = () => location.hash.replace(/^#\/?/, "");
const listeners = new Set();
let path = read();
let seen = path;

function show() {
  path = seen;
  for (const listener of listeners) listener();
  window.scrollTo(0, 0);
}

function moved() {
  if (read() === seen) return;
  seen = read();
  morph(show);
}

function subscribe(listener) {
  if (!listeners.size) for (const event of ["hashchange", "popstate"]) window.addEventListener(event, moved);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) for (const event of ["hashchange", "popstate"]) window.removeEventListener(event, moved);
  };
}

export function useRoute() {
  return useSyncExternalStore(subscribe, () => path);
}

// Changes the data and the screen in one movement. `replace` leaves no step back.
export function go(to, change, replace = false) {
  morph(() => {
    change?.();
    history[replace ? "replaceState" : "pushState"](null, "", `#/${to}`);
    seen = to;
    show();
  });
}
