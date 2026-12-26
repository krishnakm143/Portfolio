import {flushSync} from "react-dom";

export const still = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

// Lets the browser blend the old screen into the new one. Older browsers just change it.
export function morph(change) {
  if (!document.startViewTransition || still()) return change();
  // A quick second tap skips the first blend. The change itself still happens.
  document.startViewTransition(() => flushSync(change)).ready.catch(() => {});
}
