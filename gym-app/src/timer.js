import {useEffect, useState, useSyncExternalStore} from "react";

// The end time is stored, not a countdown, so locking the phone or reloading keeps the timer right.
const KEY = "next-rep-timer";
const listeners = new Set();
let timer = null;
let sound = null;

try {
  timer = JSON.parse(localStorage.getItem(KEY));
  if (timer && timer.endsAt < Date.now() - 60_000) timer = null;
} catch { /* start without a timer */ }

function set(next) {
  timer = next;
  try {
    if (next) localStorage.setItem(KEY, JSON.stringify(next));
    else localStorage.removeItem(KEY);
  } catch { /* the timer still runs in memory */ }
  for (const listener of listeners) listener();
}

// Phones allow sound only when it is prepared during a tap.
export function readySound() {
  try {
    sound ??= new AudioContext();
    sound.resume?.();
  } catch { /* no sound */ }
}

// A call, another app or a locked screen stops the sound, and an iPhone does not start it again by itself.
function wakeSound() {
  if (sound && sound.state !== "running") sound.resume().catch(() => { /* the next tap tries again */ });
}
globalThis.document?.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") wakeSound();
});

// `lead` gives time to get into position before the seconds count.
export function startTimer(seconds, details = {}) {
  readySound();
  set({kind: "rest", ...details, seconds, endsAt: Date.now() + (seconds + (details.lead ?? 0)) * 1000});
}

export function addTime(seconds) {
  if (timer) set({...timer, seconds: timer.seconds + seconds, endsAt: timer.endsAt + seconds * 1000});
}

export function stopTimer() {
  if (timer) set(null);
}

export function useTimer() {
  return useSyncExternalStore(listener => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, () => timer);
}

// The seconds left, renewed four times a second.
export function useLeft() {
  const timer = useTimer();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!timer) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [timer]);
  return timer ? Math.max(0, Math.ceil((timer.endsAt - now) / 1000)) : 0;
}

function beep(pitch, at = 0, long = 0.2) {
  if (!sound) return;
  wakeSound();
  const tone = sound.createOscillator();
  const volume = sound.createGain();
  tone.frequency.value = pitch;
  volume.gain.setValueAtTime(0.25, sound.currentTime + at);
  volume.gain.exponentialRampToValueAtTime(0.001, sound.currentTime + at + long);
  tone.connect(volume).connect(sound.destination);
  tone.start(sound.currentTime + at);
  tone.stop(sound.currentTime + at + long);
}

// A short tick for a rep or a second, a higher one to start.
export function tick(high = false) {
  navigator.vibrate?.(high ? 120 : 40);
  beep(high ? 880 : 520, 0, 0.12);
}

export function ring() {
  navigator.vibrate?.([200, 100, 200]);
  beep(880);
  beep(880, 0.25);
}

export function useTimerEnd(onEnd) {
  const current = useTimer();
  useEffect(() => {
    if (!current) return;
    const id = setTimeout(() => {
      ring();
      stopTimer();
      onEnd(current);
    }, Math.max(0, current.endsAt - Date.now()));
    return () => clearTimeout(id);
  }, [current, onEnd]);
}
