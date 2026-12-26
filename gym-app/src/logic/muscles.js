import {MOVES} from "../motion/moves.js";
import {addDays} from "./dates.js";

// The first muscle of an exercise does most of the work, so a set counts fully for it and half for the others.
function count(items) {
  const sets = {};
  for (const {exerciseId, done} of items) {
    MOVES[exerciseId]?.work.forEach((muscle, index) => { sets[muscle] = (sets[muscle] ?? 0) + done * (index ? 0.5 : 1); });
  }
  return sets;
}

export const dayLoad = day => count(day.items.map(({exerciseId, sets}) => ({exerciseId, done: sets})));

// Sets for each muscle in the last seven days, today included.
export function weekLoad(sessions, today) {
  const from = addDays(today, -6);
  return count(sessions.filter(({date}) => date >= from && date <= today).flatMap(({items}) => items.map(({exerciseId, sets}) => ({exerciseId, done: sets.filter(set => set.done).length}))));
}

// How brightly the figure shows each muscle. `full` sets are enough for the brightest.
export function levelsOf(load, full) {
  return Object.fromEntries(Object.entries(load).filter(([, sets]) => sets > 0).map(([muscle, sets]) => [muscle, Math.min(1, 0.3 + 0.7 * sets / full)]));
}

// Working time and rest, to the nearest five minutes.
export const minutesOf = items => Math.max(5, Math.round(items.reduce((sum, {sets, rest}) => sum + sets * (rest + 45), 0) / 300) * 5);
