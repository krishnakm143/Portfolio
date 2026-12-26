import {useEffect} from "react";

// Keeps the screen on during a workout, on phones that allow it.
export function useAwake() {
  useEffect(() => {
    if (!navigator.wakeLock) return;
    let lock = null;
    let live = true;
    const hold = () => {
      if (document.visibilityState !== "visible") return;
      navigator.wakeLock.request("screen").then(found => {
        if (live) lock = found;
        else found.release();
      }).catch(() => { /* low battery: the phone says no */ });
    };
    hold();
    document.addEventListener("visibilitychange", hold);
    return () => {
      live = false;
      document.removeEventListener("visibilitychange", hold);
      lock?.release();
    };
  }, []);
}
