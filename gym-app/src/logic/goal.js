import {addDays, daysBetween} from "./dates.js";
import {exercise, hasWeight, unitOf} from "./exercises.js";
import {safetyNote, targets} from "./nutrition.js";
import {startingWeight} from "./progress.js";
import {liftSeries, oneRepMax} from "./records.js";
import {currentKg, round, slopePerWeek, smooth, weightRate} from "./weights.js";

const MAX_WEEKS = 104;
const TOO_FAR = "At this speed it will take more than two years. Set a smaller goal first.";

export function trend(weights, today = weights.at(-1)?.date) {
  const rate = weights.length ? weightRate(weights, today) : null;
  return {points: smooth(weights), kgPerWeek: rate === null ? null : round(rate, 2)};
}

function arrive(left, perWeek, basis, today) {
  const weeks = left / perWeek;
  if (weeks > MAX_WEEKS) return {problem: TOO_FAR};
  return {date: addDays(today, Math.ceil(weeks * 7 - 1e-6)), weeks: Math.max(1, Math.ceil(weeks - 1e-6)), basis};
}

function weightEta(state, today) {
  const {profile, weights} = state;
  const {goal, goalKg} = profile;
  const kg = currentKg(state);
  const down = goal === "fat_loss";
  if (down ? kg <= goalKg : kg >= goalKg) return {done: true};
  const unsafe = safetyNote(profile, kg);
  if (unsafe) return {problem: unsafe};

  const direction = down ? -1 : 1;
  const actual = weightRate(weights, today);
  let pace = (actual ?? targets(profile, kg).ratePerWeek) * direction;
  if (actual !== null) {
    if (pace <= -0.05) return {problem: down ? "Your weight is going up, but your goal is to lose. Log your food every day." : "Your weight is going down, but your goal is to gain. Eat a little more."};
    if (pace < 0.05) return {problem: `Your weight has stopped moving. ${down ? "Log your food every day and we will adjust your calories." : "Eat your full calories every day and we will adjust the target."}`};
    // Never promise a date that depends on losing faster than is safe.
    if (down) pace = Math.min(pace, kg * 0.01);
  }
  if (pace <= 0) return {problem: "Your calories are already at the lowest safe level. Walk a little more and a date will appear."};
  return arrive(Math.abs(goalKg - kg), pace, actual === null ? "plan" : "trend", today);
}

// Steps gained in a week before there is a trend: fewer than the plan tries for, because some weeks go badly.
const STEPS_A_WEEK = {new: 1, some: 0.5, regular: 0.25};

function liftEta({profile, plan, sessions}, today) {
  const {liftGoal, experience} = profile;
  const move = exercise(liftGoal?.exerciseId);
  if (!move) return {problem: "Go to Settings and pick a goal for one lift."};
  const series = liftSeries(sessions, move.id);
  if (series.some(({value}) => value >= liftGoal.target)) return {done: true};

  const recent = series.filter(({date}) => date > addDays(today, -56));
  // The best of the last few workouts, so one bad day does not move the date.
  const latest = Math.max(0, ...series.slice(-3).map(({value}) => value));
  if (recent.length >= 4 && daysBetween(recent[0].date, recent.at(-1).date) >= 14) {
    const pace = slopePerWeek(recent);
    if (pace <= latest * -0.002) return {problem: `${move.name} is going down right now. Check your sleep, food and rest.`};
    if (pace < latest * 0.001) return {problem: `${move.name} has stopped moving. Focus on finishing your reps for a few weeks.`};
    return arrive(liftGoal.target - latest, pace, "trend", today);
  }

  const reps = plan?.days.flatMap(day => day.items).find(item => item.exerciseId === move.id)?.reps ?? 5;
  const now = latest || (hasWeight(move) ? oneRepMax(startingWeight(move, profile), reps) : reps);
  // The careful first weight can already be past a small goal. One workout will settle it.
  if (now >= liftGoal.target) return {date: addDays(today, 7), weeks: 1, basis: "plan"};
  return arrive(liftGoal.target - now, move.step * STEPS_A_WEEK[experience], "plan", today);
}

// Where this person started, where they are and where they go. Nothing before there is a number to show.
export function goalPath(state) {
  const {goal, startKg, goalKg, liftGoal} = state.profile;
  if (goal !== "strength") return goalKg === null || goalKg === startKg ? null : {from: startKg, now: currentKg(state), to: goalKg, unit: "kg"};
  const values = liftSeries(state.sessions, liftGoal?.exerciseId).map(({value}) => value);
  if (!values.length || values[0] >= liftGoal.target) return null;
  return {from: values[0], now: Math.max(...values), to: liftGoal.target, unit: unitOf(exercise(liftGoal.exerciseId))};
}

export function eta(state, today) {
  if (!state.profile) return {problem: "Set your goal first."};
  return state.profile.goal === "strength" ? liftEta(state, today) : weightEta(state, today);
}
