import {flushSync} from "react-dom";

export const still = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

// Safari has open reports of pages that turn black when it blends two screens with 3D on them, so there the new screen comes in with plain CSS.
export const blends = Boolean(document.startViewTransition) && navigator.vendor !== "Apple Computer, Inc.";

// Lets the browser blend the old screen into the new one.
export function morph(change) {
  if (!blends || still()) return change();
  // A quick second tap skips the first blend. The change itself still happens.
  document.startViewTransition(() => flushSync(change)).ready.catch(() => {});
}
