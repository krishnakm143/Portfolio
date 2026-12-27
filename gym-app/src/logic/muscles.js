import {MOVES} from "../motion/moves.js";
import {addDays} from "./dates.js";
import {exercise, hasSides, inEachHand} from "./exercises.js";

// The first muscle of an exercise does most of the work, so a set counts fully for it and half for the others.
function count(items) {
  const sets = {};
  for (const {exerciseId, done} of items) {
    MOVES[exerciseId]?.work.forEach((muscle, index) => { sets[muscle] = (sets[muscle] ?? 0) + done * (index ? 0.5 : 1); });
  }
  return sets;
}

export const mainMuscle = id => MOVES[id]?.work[0];
export const dayLoad = day => count(day.items.map(({exerciseId, sets}) => ({exerciseId, done: sets})));

const doneOf = items => items.map(({exerciseId, sets}) => ({exerciseId, done: sets.filter(set => set.done).length}));
export const sessionLoad = session => count(doneOf(session.items));

// All the weight moved in a workout: both dumbbells and both sides count.
export function liftedIn({items}) {
  return items.reduce((sum, {exerciseId, sets}) => {
    const move = exercise(exerciseId);
    const times = (inEachHand(move) ? 2 : 1) * (hasSides(move) ? 2 : 1);
    return sum + sets.reduce((kg, {weight, reps, done}) => kg + (done && weight ? weight * reps * times : 0), 0);
  }, 0);
}

// What a finished workout came to. A workout that was left open for hours has no honest length.
export function sessionFacts({items, startedAt, finishedAt}) {
  const minutes = Math.max(1, Math.round((Date.parse(finishedAt) - Date.parse(startedAt)) / 60000));
  const done = items.flatMap(({exerciseId, sets}) => sets.filter(set => set.done).map(({reps}) => exercise(exerciseId).kind === "timed" ? 0 : reps));
  return {minutes: minutes <= 240 ? minutes : null, sets: done.length, reps: done.reduce((sum, reps) => sum + reps, 0)};
}

// Sets for each muscle in the last seven days, today included.
export function weekLoad(sessions, today) {
  const from = addDays(today, -6);
  return count(sessions.filter(({date}) => date >= from && date <= today).flatMap(({items}) => doneOf(items)));
}

// How brightly the figure shows each muscle. `full` sets are enough for the brightest.
export function levelsOf(load, full) {
  return Object.fromEntries(Object.entries(load).filter(([, sets]) => sets > 0).map(([muscle, sets]) => [muscle, Math.min(1, 0.3 + 0.7 * sets / full)]));
}

// Working time and rest, to the nearest five minutes.
export const minutesOf = items => Math.max(5, Math.round(items.reduce((sum, {sets, rest}) => sum + sets * (rest + 45), 0) / 300) * 5);
