import {useEffect, useSyncExternalStore} from "react";

// The end time is stored, not a countdown, so locking the phone or reloading keeps the timer right.
const KEY = "agla-rep-timer";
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

export function startTimer(seconds, details = {}) {
  // Phones allow sound only when it is prepared during a tap.
  try {
    sound ??= new AudioContext();
    sound.resume?.();
  } catch { /* no sound */ }
  set({kind: "rest", ...details, seconds, endsAt: Date.now() + seconds * 1000});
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

function ring() {
  navigator.vibrate?.([200, 100, 200]);
  if (!sound) return;
  for (const at of [0, 0.25]) {
    const tone = sound.createOscillator();
    const volume = sound.createGain();
    tone.frequency.value = 880;
    volume.gain.setValueAtTime(0.25, sound.currentTime + at);
    volume.gain.exponentialRampToValueAtTime(0.001, sound.currentTime + at + 0.2);
    tone.connect(volume).connect(sound.destination);
    tone.start(sound.currentTime + at);
    tone.stop(sound.currentTime + at + 0.2);
  }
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
