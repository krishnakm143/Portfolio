import {useSyncExternalStore} from "react";

// The browser's own install question is kept until the member taps our button. iPhones have none, so there we explain it.
const KEY = "next-rep-install";
const listeners = new Set();
let question = null;
let hidden = false;

try {
  hidden = localStorage.getItem(KEY) === "later";
} catch { /* show the hint */ }

const tell = () => { for (const listener of listeners) listener(); };

window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  question = event;
  tell();
});
window.addEventListener("appinstalled", () => {
  question = null;
  tell();
});

export const isInstalled = () => navigator.standalone === true || (window.matchMedia?.("(display-mode: standalone)").matches ?? false);
export const isIPhone = () => navigator.vendor === "Apple Computer, Inc." && navigator.maxTouchPoints > 1;

const wayNow = () => isInstalled() ? null : question ? "button" : isIPhone() ? "share" : null;
const subscribe = listener => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

// "button" when the browser can install the app, "share" on an iPhone, null when there is nothing to do.
export const useInstall = () => useSyncExternalStore(subscribe, wayNow);
export const useInstallHidden = () => useSyncExternalStore(subscribe, () => hidden);

export async function install() {
  const asked = question;
  question = null;
  await asked?.prompt();
  tell();
}

export function hideInstall() {
  hidden = true;
  try {
    localStorage.setItem(KEY, "later");
  } catch { /* it comes back next time */ }
  tell();
}
