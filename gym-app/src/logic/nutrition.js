import {daysBetween} from "./dates.js";
import {bmi, currentKg, leanerKg, round, weightRate} from "./weights.js";

const KCAL_PER_KG = 7700;
const ACTIVITY = {sitting: 1.35, standing: 1.5, moving: 1.65};
const SEX = {male: {bmr: 5, floor: 1500}, female: {bmr: -161, floor: 1200}, skip: {bmr: -78, floor: 1350}};
const MAX_CUT = 0.25;
const MAX_MOVE = 200;

const to50 = value => Math.round(value / 50) * 50;
const upTo50 = value => Math.ceil(value / 50 - 1e-6) * 50;
const perDay = kgPerWeek => kgPerWeek * KCAL_PER_KG / 7;
const perWeek = kcal => kcal * 7 / KCAL_PER_KG;

// Why this person must not be on a diet or a bulk right now, or null.
export function safetyNote(profile, kg) {
  if (profile.age < 18) return "You are under 18, so we will not cut or add calories. Eat full meals and focus on your workouts.";
  if (profile.condition && !profile.doctorOk) return "Talk to a doctor first. Until they say yes, calories stay at maintenance and protein stays normal.";
  if (profile.goal === "fat_loss" && bmi(kg, profile.heightCm) < 18.5) return "You are already light for your height, so we will not cut calories.";
  return null;
}

function reachedGoal({goal, goalKg}, kg) {
  if (goalKg === null) return false;
  return goal === "fat_loss" ? kg <= goalKg : goal === "muscle" && kg >= goalKg;
}

function energy(profile, kg) {
  const {age, heightCm, sex, activity, daysPerWeek} = profile;
  const bmr = 10 * kg + 6.25 * heightCm - 5 * age + SEX[sex].bmr;
  const maintenance = bmr * (ACTIVITY[activity] + 0.03 * daysPerWeek);
  return {maintenance, lowest: Math.max(SEX[sex].floor, maintenance * (1 - MAX_CUT))};
}

export function targets(profile, kg) {
  const {goal, sex, heightCm} = profile;
  const {maintenance, lowest} = energy(profile, kg);
  const {floor} = SEX[sex];
  // A high-protein target can be wrong with some conditions, such as kidney disease, so a doctor's yes comes first.
  const perKg = profile.condition && !profile.doctorOk ? 0.8 : goal === "fat_loss" ? 2 : 1.8;
  const protein = Math.round(leanerKg(kg, heightCm) * perKg / 5) * 5;
  const answer = (kcal, ratePerWeek, note = null) => ({
    kcal: Math.max(to50(kcal), upTo50(floor)), protein, maintenance: to50(maintenance), ratePerWeek: round(ratePerWeek, 3), note
  });

  const unsafe = safetyNote(profile, kg);
  if (unsafe) return answer(maintenance, 0, unsafe);
  if (reachedGoal(profile, kg)) return answer(maintenance, 0, "You have reached your goal weight. Now the job is to keep it.");
  if (goal === "muscle") return answer(maintenance + 250, kg * 0.0025);
  if (goal === "strength") return answer(maintenance + 100, perWeek(100));

  const rate = kg * 0.006;
  const wanted = maintenance - perDay(rate);
  if (wanted >= lowest) return answer(Math.max(to50(wanted), upTo50(lowest)), -rate);
  const note = lowest === floor
    ? `We will not go below ${floor} kcal, so your weight will drop a little slower.`
    : "We will not cut more than 25% of your calories, so your weight will drop a little slower.";
  return answer(upTo50(lowest), -Math.max(0, perWeek(maintenance - lowest)), note);
}

const speed = kgPerWeek => {
  const size = round(Math.abs(kgPerWeek), 2);
  if (size < 0.05) return "almost steady";
  return `${kgPerWeek < 0 ? "dropping" : "rising"} ${size} kg a week`;
};

export function reviewCalories(state, today) {
  const {profile, calories, weights} = state;
  if (!profile || !calories?.setOn || !calories.kcal || daysBetween(calories.setOn, today) < 7) return null;
  const kg = currentKg(state);
  const change = (kcal, why) => kcal === calories.kcal ? null : {kcal, delta: kcal - calories.kcal, why};

  const unsafe = safetyNote(profile, kg);
  if (unsafe) {
    // The formula is the only safe guide here, and it only ever lifts a cut that is still running.
    return change(Math.max(calories.kcal, Math.min(targets(profile, kg).kcal, calories.kcal + MAX_MOVE)), unsafe);
  }

  const actual = weightRate(weights, today);
  if (actual === null) return null;
  const {ratePerWeek} = targets(profile, kg);
  const {maintenance, lowest} = energy(profile, kg);
  const move = to50(Math.max(-MAX_MOVE, Math.min(MAX_MOVE, perDay(ratePerWeek - actual) / 2)));
  if (!move) return null;
  const least = upTo50(lowest);
  const most = to50(maintenance * (1 + MAX_CUT));
  let kcal = calories.kcal + move;
  // At a cap the number may stop short, but it never turns against what the scale says.
  if (move < 0) kcal = Math.min(calories.kcal, Math.max(kcal, least));
  else kcal = Math.max(calories.kcal, Math.min(kcal, most));
  const goalText = ratePerWeek === 0 ? "to stay the same" : `to ${ratePerWeek < 0 ? "lose" : "gain"} ${round(Math.abs(ratePerWeek), 2)} kg a week`;
  return change(kcal, `Your weight is ${speed(actual)} and the target is ${goalText}, so eat ${Math.abs(kcal - calories.kcal)} kcal ${kcal < calories.kcal ? "less" : "more"} a day.`);
}

// Calories and protein to aim for today. The calories may have been changed since by the weekly review.
export function dayGoals({profile, weights, calories}) {
  const goal = targets(profile, weights.at(-1)?.kg ?? profile.startKg);
  return {...goal, kcal: calories.kcal || goal.kcal};
}
