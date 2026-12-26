import {addDays, daysBetween} from "./dates.js";
import {exercise, hasWeight} from "./exercises.js";
import {safetyNote, targets} from "./nutrition.js";
import {startingWeight} from "./progress.js";
import {liftSeries, oneRepMax} from "./records.js";
import {currentKg, round, slopePerWeek, smooth, weightRate} from "./weights.js";

const MAX_WEEKS = 104;
const TOO_FAR = "Is speed se do saal se zyada lagenge. Pehle ek chhota goal rakho.";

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
    if (pace <= -0.05) return {problem: down ? "Weight abhi badh raha hai, jabki goal kam karna hai. Khana roz log karo." : "Weight abhi kam ho raha hai, jabki goal badhana hai. Thoda zyada khao."};
    if (pace < 0.05) return {problem: `Weight abhi ruka hua hai. ${down ? "Khana roz log karo, calories hum adjust karenge." : "Roz ki calories poori karo, target hum adjust karenge."}`};
    // Never promise a date that depends on losing faster than is safe.
    if (down) pace = Math.min(pace, kg * 0.01);
  }
  if (pace <= 0) return {problem: "Calories pehle hi sabse kam safe level par hain. Thoda zyada chalo, date tab banegi."};
  return arrive(Math.abs(goalKg - kg), pace, actual === null ? "plan" : "trend", today);
}

// Steps gained in a week before there is a trend: fewer than the plan tries for, because some weeks go badly.
const STEPS_A_WEEK = {new: 1, some: 0.5, regular: 0.25};

function liftEta({profile, plan, sessions}, today) {
  const {liftGoal, experience} = profile;
  const move = exercise(liftGoal?.exerciseId);
  if (!move) return {problem: "Settings mein jaakar ek lift ka goal chuno."};
  const series = liftSeries(sessions, move.id);
  if (series.some(({value}) => value >= liftGoal.target)) return {done: true};

  const recent = series.filter(({date}) => date > addDays(today, -56));
  // The best of the last few workouts, so one bad day does not move the date.
  const latest = Math.max(0, ...series.slice(-3).map(({value}) => value));
  if (recent.length >= 4 && daysBetween(recent[0].date, recent.at(-1).date) >= 14) {
    const pace = slopePerWeek(recent);
    if (pace <= latest * -0.002) return {problem: `${move.name} abhi neeche ja raha hai. Neend, khana aur aaram check karo.`};
    if (pace < latest * 0.001) return {problem: `${move.name} abhi ruka hua hai. Kuch hafte reps poore karne par dhyan do.`};
    return arrive(liftGoal.target - latest, pace, "trend", today);
  }

  const reps = plan?.days.flatMap(day => day.items).find(item => item.exerciseId === move.id)?.reps ?? 5;
  const now = latest || (hasWeight(move) ? oneRepMax(startingWeight(move, profile), reps) : reps);
  // The careful first weight can already be past a small goal. One workout will settle it.
  if (now >= liftGoal.target) return {date: addDays(today, 7), weeks: 1, basis: "plan"};
  return arrive(liftGoal.target - now, move.step * STEPS_A_WEEK[experience], "plan", today);
}

export function eta(state, today) {
  if (!state.profile) return {problem: "Pehle apna goal set karo."};
  return state.profile.goal === "strength" ? liftEta(state, today) : weightEta(state, today);
}
