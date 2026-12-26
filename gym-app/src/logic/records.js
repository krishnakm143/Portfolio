import {exercise, hasWeight, unitOf} from "./exercises.js";
import {round} from "./weights.js";

export function oneRepMax(kg, reps) {
  if (!(reps >= 1)) return 0;
  return reps === 1 ? kg : kg * (1 + Math.min(reps, 12) / 30);
}

function bestSet({exerciseId, sets}) {
  const move = exercise(exerciseId);
  if (!move) return null;
  let best = null;
  for (const {weight, reps, done} of sets) {
    if (!done) continue;
    const value = hasWeight(move) ? round(oneRepMax(weight ?? 0, reps)) : reps;
    if (value > (best?.value ?? 0)) best = {value, unit: unitOf(move), set: {weight, reps}};
  }
  return best;
}

export function bests(sessions) {
  const found = {};
  for (const session of sessions) {
    for (const item of session.items) {
      const best = bestSet(item);
      if (best && best.value > (found[item.exerciseId]?.value ?? 0)) {
        found[item.exerciseId] = {value: best.value, unit: best.unit, date: session.date, set: best.set};
      }
    }
  }
  return found;
}

export function newRecords(session, earlier) {
  const before = bests(earlier);
  return Object.entries(bests([session]))
    .filter(([id, {value}]) => before[id] && value > before[id].value)
    .map(([exerciseId, {value, unit}]) => ({exerciseId, value, unit}));
}

export function liftSeries(sessions, exerciseId) {
  return sessions.flatMap(session => {
    const best = bests([session])[exerciseId];
    return best ? [{date: session.date, value: best.value}] : [];
  });
}
