import {daysBetween} from "./dates.js";
import {exercise, hasWeight} from "./exercises.js";
import {leanerKg} from "./weights.js";

const LOWER = ["squat", "hinge", "lunge", "calf"];
const SEX = {male: {lower: 1, upper: 1}, female: {lower: 0.7, upper: 0.55}, skip: {lower: 0.85, upper: 0.78}};
const EXPERIENCE = {new: 1, some: 1.6, regular: 2.1};
const LEAST_KG = {barbell: 20, dumbbell: 2.5, machine: 5};
const LEAST = {bodyweight: 3, timed: 10};
const MOST = {bodyweight: 25, timed: 90};
const LONG_BREAK = 21;

const floorTo = (value, step) => Math.floor(value / step + 1e-6) * step;
const show = value => String(Number(value.toFixed(2)));

export function estimatedStart(item, profile) {
  const part = LOWER.includes(item.pattern) ? "lower" : "upper";
  return leanerKg(profile.startKg, profile.heightCm) * item.start * SEX[profile.sex][part] * EXPERIENCE[profile.experience];
}

export function startingWeight(item, profile) {
  if (!hasWeight(item)) return null;
  return Math.max(LEAST_KG[item.kind], floorTo(estimatedStart(item, profile), item.step));
}

// What happened to one exercise in one workout, or null when no set of it was done.
export function attempt(session, id, weighted) {
  const item = session.items.find(entry => entry.exerciseId === id && entry.sets.some(set => set.done));
  if (!item) return null;
  const {target} = item;
  const done = item.sets.filter(set => set.done);
  const full = done.filter(set => set.reps >= target.reps);
  const success = full.length >= target.sets;
  const base = weighted
    ? Math.min(...done.map(set => set.weight ?? target.weight))
    : success ? Math.min(...full.map(set => set.reps)) : target.reps;
  return {date: session.date, target, success, base};
}

function nextWeight({base, target, success}, missedTwice, away, item, move) {
  const least = LEAST_KG[move.kind];
  const lower = Math.max(least, floorTo(base * 0.9, move.step));
  if (away > LONG_BREAK) {
    return [lower, lower < base ? `Back after ${away} days, so we start ${show(base - lower)} kg lighter` : `Back after ${away} days, so we start with a light weight`];
  }
  if (item.reps > target.reps) {
    // The plan now asks for more reps than last time, so the same bar would be too heavy.
    const same = base * (1 + target.reps / 30) / (1 + item.reps / 30);
    return [Math.max(least, floorTo(same, move.step)), "More reps now, so the weight is set to match"];
  }
  if (success) {
    const up = Math.max(least, floorTo(base + move.step, move.step));
    const at = base === target.weight ? "" : ` at ${show(base)} kg`;
    return [up, `All reps done last time${at}, so +${show(up - base)} kg`];
  }
  if (missedTwice) {
    return [lower, lower < base ? `Missed reps twice, so ${show(base - lower)} kg lighter, then we build up again` : "This is the lightest weight, so finish your reps here"];
  }
  return [Math.max(least, base), "Missed some reps last time, so the same weight again"];
}

function nextReps({base, success}, missedTwice, away, move) {
  const timed = move.kind === "timed";
  const unit = timed ? "second" : "reps";
  const least = LEAST[move.kind];
  const most = MOST[move.kind];
  const lower = Math.max(least, Math.min(most, floorTo(base * 0.9, move.step)));
  if (away > LONG_BREAK) return [lower, `Back after ${away} days, so we start with fewer ${unit}`];
  if (success) {
    if (base >= most) return [most, `You reached ${most} ${unit}. Now go slower or pick a harder exercise`];
    const up = Math.min(most, base + move.step);
    return [up, `${timed ? "Full time held" : "All reps done"} last time, so +${up - base} ${timed ? "seconds" : up - base === 1 ? "rep" : "reps"}`];
  }
  if (missedTwice) return [lower, `Missed the target twice, so fewer ${unit}`];
  return [Math.min(most, base), "Missed the target last time, so the same target again"];
}

export function prescribe(item, sessions, profile, today) {
  const move = exercise(item.exerciseId);
  const weighted = hasWeight(move);
  const [last, before] = sessions.map(session => attempt(session, move.id, weighted)).filter(Boolean).slice(-2).reverse();
  const {sets, reps} = item;
  if (!last) {
    return {weight: startingWeight(move, profile), reps, sets, why: weighted ? "First time, so we start light" : "First time, so focus on your form"};
  }
  const missedTwice = !last.success && Boolean(before) && !before.success && before.base === last.base;
  const away = daysBetween(last.date, today);
  if (weighted) {
    const [weight, why] = nextWeight(last, missedTwice, away, item, move);
    return {weight, reps, sets, why};
  }
  const [next, why] = nextReps(last, missedTwice, away, move);
  return {weight: null, reps: next, sets, why};
}

export function startSession(state, today, nowIso) {
  // A second tap must not throw away the workout that is already running.
  if (state.active) return state.active;
  const day = state.plan.days[state.nextDay % state.plan.days.length];
  return {
    id: `s-${nowIso}`,
    date: today,
    dayName: day.name,
    startedAt: nowIso,
    finishedAt: null,
    items: day.items.map(item => {
      const {weight, reps, sets} = prescribe(item, state.sessions, state.profile, today);
      return {
        exerciseId: item.exerciseId,
        target: {weight, reps, sets},
        rest: item.rest,
        sets: Array.from({length: sets}, () => ({weight, reps, done: false}))
      };
    })
  };
}

export function finishSession(state, nowIso) {
  const {active, plan, nextDay} = state;
  if (!active) return state;
  if (!active.items.some(item => item.sets.some(set => set.done))) return {...state, active: null};
  return {
    ...state,
    active: null,
    sessions: [...state.sessions, {...active, finishedAt: nowIso}],
    nextDay: (nextDay + 1) % plan.days.length
  };
}
