import {createElement, useEffect, useLayoutEffect, useSyncExternalStore} from "react";

const listeners = new Set();
const tell = () => listeners.forEach(listener => listener());
const places = new Map();
let place = history.state?.place ?? newPlace();
let restore = null;

function newPlace() {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

history.scrollRestoration = "manual";
history.replaceState({...history.state, place}, "");

window.addEventListener("popstate", event => {
  places.set(place, window.scrollY);
  place = event.state?.place ?? newPlace();
  restore = places.get(place) ?? 0;
  tell();
});

export function go(to, {replace = false} = {}) {
  if (to === location.pathname + location.search) return;
  if (replace) {
    if (to.split("?")[0] !== location.pathname) restore = 0;
    history.replaceState({...history.state, place}, "", to);
  } else {
    places.set(place, window.scrollY);
    place = newPlace();
    restore = 0;
    history.pushState({place, inside: true}, "", to);
  }
  tell();
}

// Back inside the app when there is somewhere to go, else to the given page.
export function back(fallback) {
  if (history.state?.inside) history.back();
  else go(fallback, {replace: true});
}

const read = () => location.pathname + location.search;
const subscribe = listener => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function useRoute() {
  const url = useSyncExternalStore(subscribe, read);
  const [path, search = ""] = url.split("?");
  return {path, query: new URLSearchParams(search), parts: path.split("/").filter(Boolean)};
}

export function useScrollMemory(path) {
  useLayoutEffect(() => {
    if (restore === null) return;
    window.scrollTo(0, restore);
    restore = null;
  }, [path]);
  // Mobile browsers may drop a page in the background; keep its place through a reload.
  useEffect(() => {
    const key = "gym-scroll";
    const kept = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (kept?.url === read()) setTimeout(() => window.scrollTo(0, kept.y), 400);
    const save = () => sessionStorage.setItem(key, JSON.stringify({url: read(), y: window.scrollY}));
    window.addEventListener("pagehide", save);
    return () => window.removeEventListener("pagehide", save);
  }, []);
}

export function Link({to, onClick, ...rest}) {
  function follow(event) {
    onClick?.(event);
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    go(to);
  }
  return createElement("a", {href: to, onClick: follow, ...rest});
}
