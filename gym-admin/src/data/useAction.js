import {useRef, useState} from "react";

// One tap, one request: a second tap while the first is on its way does nothing.
export function useAction(work, failed) {
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  async function run() {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      await work();
    } catch (error) {
      if (!error.code) throw error;
      failed(error);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  return {busy, run};
}
