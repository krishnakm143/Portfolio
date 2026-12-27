import {dayKey, isDayKey} from "./dates.js";
import {EXERCISES, exercise, hasWeight, unitOf} from "./exercises.js";
import {FIGURES} from "./figure.js";
import {canBeLiftGoal} from "./plan.js";
import {bmi} from "./weights.js";

const GOALS = ["fat_loss", "muscle", "strength"];
const SEXES = ["male", "female", "skip"];
const ACTIVITIES = ["sitting", "standing", "moving"];
const EXPERIENCES = ["new", "some", "regular"];
const EQUIPMENT = ["gym", "dumbbells", "none"];
const POSES = ["front", "side", "back"];
const LIFT_TARGET = {kg: [5, 500], reps: [1, 200], sec: [10, 900]};
const LEAST_BMI = 18.5;

export function num(text) {
  if (typeof text === "number") return Number.isFinite(text) ? text : null;
  if (typeof text !== "string") return null;
  let plain = text.replace(/\s/g, "");
  // "1,200" is twelve hundred, "72,5" is seventy-two and a half.
  if (/^-?[1-9]\d{0,2}(,\d{2,3})*,\d{3}(\.\d+)?$/.test(plain)) plain = plain.replaceAll(",", "");
  plain = plain.replace(",", ".");
  return /^-?(\d+\.?\d*|\.\d+)$/.test(plain) ? Number(plain) : null;
}

const within = (value, [low, high]) => value !== null && value >= low && value <= high;

function goalWeightError({goal, heightCm, startKg, goalKg}) {
  if (!within(goalKg, [30, 300])) return "Enter a goal weight from 30 to 300 kg.";
  const healthy = heightCm === null ? null : Math.ceil(LEAST_BMI * (heightCm / 100) ** 2 * 2) / 2;
  if (healthy !== null && bmi(goalKg, heightCm) < LEAST_BMI) return `That weight is too low for your height. Keep it at ${healthy} kg or more.`;
  if (startKg === null) return null;
  if (goal === "fat_loss" && goalKg >= startKg) return "To lose fat, your goal weight must be lower than your weight now.";
  if (goal === "muscle" && goalKg <= startKg) return "To build muscle, your goal weight must be higher than your weight now.";
  return null;
}

function readLiftGoal(liftGoal, equipment) {
  const move = exercise(liftGoal?.exerciseId);
  if (!move) return {error: "Pick one lift to improve."};
  if (equipment && !canBeLiftGoal(move, equipment)) return {error: "You cannot do that lift with this equipment. Pick another."};
  const target = num(liftGoal.target);
  const unit = unitOf(move);
  const [low, high] = LIFT_TARGET[unit];
  if (!within(target, [low, high])) return {error: `Enter a target from ${low} to ${high} ${unit}.`};
  return {liftGoal: {exerciseId: move.id, target}};
}

export function checkProfile(draft) {
  const errors = {};
  const oneOf = (field, options, text) => {
    if (options.includes(draft[field])) return draft[field];
    errors[field] = text;
    return null;
  };
  const between = (field, range, text) => {
    const value = num(draft[field]);
    if (within(value, range)) return value;
    errors[field] = text;
    return null;
  };

  const goal = oneOf("goal", GOALS, "Pick your goal.");
  const age = between("age", [14, 90], "Enter an age from 14 to 90.");
  const sex = oneOf("sex", SEXES, "Pick one option.");
  const heightCm = between("heightCm", [120, 230], "Enter a height from 120 to 230 cm (3'11\" to 7'6\").");
  const startKg = between("startKg", [30, 300], "Enter a weight from 30 to 300 kg.");
  const activity = oneOf("activity", ACTIVITIES, "Tell us how active your day is.");
  const experience = oneOf("experience", EXPERIENCES, "Pick your gym experience.");
  const daysPerWeek = oneOf("daysPerWeek", [2, 3, 4, 5, 6], "Pick 2 to 6 days a week.");
  const equipment = oneOf("equipment", EQUIPMENT, "Pick the equipment you have.");

  let goalKg = null;
  let liftGoal = null;
  if (goal === "strength") {
    const read = readLiftGoal(draft.liftGoal, equipment);
    if (read.error) errors.liftGoal = read.error;
    else liftGoal = read.liftGoal;
  } else if (goal) {
    goalKg = num(draft.goalKg);
    if (goal === "fat_loss" && heightCm !== null && startKg !== null && bmi(startKg, heightCm) < LEAST_BMI) {
      errors.goal = "You are already light for your height. Pick the muscle or strength goal.";
    } else {
      const error = goalWeightError({goal, heightCm, startKg, goalKg});
      if (error) errors.goalKg = error;
    }
  }

  // The lift is picked from the plan, so setup needs the rest of the profile before there is a lift.
  if (Object.keys(errors).some(field => field !== "liftGoal")) return {errors, profile: null};
  const condition = draft.condition === true;
  return {
    errors,
    profile: {
      goal, age: Math.floor(age), sex, heightCm, startKg, goalKg, activity, experience, daysPerWeek, equipment,
      condition, doctorOk: condition && draft.doctorOk === true,
      liftGoal,
      createdOn: isDayKey(draft.createdOn) ? draft.createdOn : dayKey(new Date())
    }
  };
}

// The checks below read a file that may come from anywhere, so nothing in it is trusted.
const isObject = value => typeof value === "object" && value !== null && !Array.isArray(value);
const isText = (value, most = 300) => typeof value === "string" && value.length <= most;
const isId = value => isText(value, 100) && value.length > 0;
const isTime = value => isText(value, 40) && !Number.isNaN(Date.parse(value));
const isNumber = (value, low, high) => Number.isFinite(value) && value >= low && value <= high;
const isWhole = (value, low, high) => Number.isInteger(value) && isNumber(value, low, high);
const isBool = value => typeof value === "boolean";
const isList = (value, most, check) => Array.isArray(value) && value.length <= most && value.every(check);
const isOneOf = (value, options) => options.includes(value);
const orNull = (value, check) => value === null || check(value);
const noRepeats = values => new Set(values).size === values.length;

const EXERCISE_IDS = EXERCISES.map(({id}) => id);
const AREAS = ["shoulders", "chest", "arms", "back", "waist", "legs"];
const MUSCLES = ["chest", "back", "shoulders", "arms", "legs", "glutes", "core"];

function isProfile(value) {
  if (!isObject(value)) return false;
  const numbers = [value.age, value.heightCm, value.startKg, ...[value.goalKg, value.liftGoal?.target].filter(item => item !== null && item !== undefined)];
  return numbers.every(Number.isFinite) && isBool(value.condition) && isBool(value.doctorOk) && isDayKey(value.createdOn)
    && Object.keys(checkProfile(value).errors).length === 0;
}

const isPlanItem = item => isObject(item) && isOneOf(item.exerciseId, EXERCISE_IDS)
  && isWhole(item.sets, 1, 10) && isWhole(item.reps, 1, 600) && isNumber(item.rest, 0, 900);

const isPlan = plan => isObject(plan) && plan.days?.length > 0
  && isList(plan.days, 7, day => isObject(day) && isText(day.name, 60) && day.items?.length > 0 && isList(day.items, 15, isPlanItem));

const isWeight = (value, id) => hasWeight(exercise(id)) ? isNumber(value, 0, 1000) : value === null;

const isSessionItem = item => isObject(item) && isOneOf(item.exerciseId, EXERCISE_IDS) && isNumber(item.rest, 0, 900)
  && isObject(item.target) && isWeight(item.target.weight, item.exerciseId) && isWhole(item.target.reps, 1, 600) && isWhole(item.target.sets, 1, 10)
  && isList(item.sets, 20, set => isObject(set) && isWeight(set.weight, item.exerciseId) && isNumber(set.reps, 0, 1000) && isBool(set.done));

const isSession = finished => session => isObject(session) && isId(session.id) && isDayKey(session.date) && isText(session.dayName, 60)
  && isTime(session.startedAt) && (finished ? isTime(session.finishedAt) : session.finishedAt === null)
  && isList(session.items, 20, isSessionItem);

const isFoodDay = ([date, items]) => isDayKey(date) && isList(items, 100, item =>
  isObject(item) && isId(item.id) && isText(item.name, 100) && isNumber(item.kcal, 0, 10_000) && isNumber(item.protein, 0, 1000));

const isFood = food => isObject(food) && Object.keys(food).length <= 5000 && Object.entries(food).every(isFoodDay);

const isCalories = value => isObject(value) && orNull(value.kcal, kcal => isNumber(kcal, 0, 10_000)) && orNull(value.setOn, isDayKey)
  && isList(value.history, 1000, item => isObject(item) && isDayKey(item.date) && isNumber(item.kcal, 0, 10_000)
    && isNumber(item.delta, -10_000, 10_000) && isText(item.why, 500));

const isResult = value => isObject(value) && isOneOf(value.status, ["ok", "retake", "cannot_check"]) && isText(value.message, 1000)
  && isList(value.areas, 6, item => isObject(item) && isOneOf(item.area, AREAS) && isOneOf(item.change, ["up", "down", "same", "unclear"]) && isText(item.note, 500))
  && orNull(value.suggestion, item => isObject(item) && isOneOf(item.muscle, MUSCLES) && isOneOf(item.sets, [1, 2]) && isText(item.why, 500))
  && isText(value.tip, 1000) && isNumber(value.left, 0, 10_000);

const isCheckin = value => isObject(value) && isId(value.id) && isDayKey(value.date)
  && value.poses?.length > 0 && isList(value.poses, 3, pose => isOneOf(pose, POSES)) && noRepeats(value.poses)
  && orNull(value.result, isResult) && orNull(value.resultError, text => isText(text, 1000)) && isBool(value.applied);

const isSettings = value => isObject(value) && isText(value.accessCode, 200) && orNull(value.consentOn, isDayKey)
  && (value.figure === undefined || Object.hasOwn(FIGURES, value.figure));

const isTuneItem = item => isObject(item) && isWhole(item.day, 0, 6) && isOneOf(item.exerciseId, EXERCISE_IDS)
  && (item.sets === undefined || isWhole(item.sets, 1, 10));

const isTuneChange = change => isObject(change) && isOneOf(change.kind, ["add", "cut", "swap"]) && isText(change.why, 300)
  && change.items?.length > 0 && isList(change.items, 40, isTuneItem) && (change.kind !== "swap" || (isOneOf(change.to, EXERCISE_IDS) && change.items.every(({sets}) => sets > 0)));

const isTuning = value => isObject(value) && isBool(value.on) && orNull(value.checkedOn, isDayKey)
  && isList(value.log, 1000, item => isObject(item) && isDayKey(item.date) && isBool(item.seen) && isBool(item.undone) && isList(item.changes, 5, isTuneChange))
  && noRepeats(value.log.map(({date}) => date));

const STATE_CHECKS = {
  profile: isProfile,
  plan: isPlan,
  nextDay: value => isWhole(value, 0, 6),
  active: value => orNull(value, isSession(false)),
  sessions: value => isList(value, 5000, isSession(true)) && noRepeats(value.map(({id}) => id)),
  weights: value => isList(value, 10_000, item => isObject(item) && isDayKey(item.date) && isNumber(item.kg, 20, 400)) && noRepeats(value.map(({date}) => date)),
  food: isFood,
  calories: isCalories,
  checkins: value => isList(value, 1000, isCheckin) && noRepeats(value.map(({id}) => id)),
  tuning: isTuning,
  settings: isSettings
};

const JPEG = "data:image/jpeg;base64,";
const MAX_PHOTO = 3_000_000;

function isPhoto(photo, checkins) {
  return isObject(photo) && isOneOf(photo.pose, POSES) && isText(photo.dataUrl, MAX_PHOTO) && photo.dataUrl.startsWith(JPEG)
    && (photo.dataUrl.length - JPEG.length) % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(photo.dataUrl.slice(JPEG.length))
    && checkins.some(({id, poses}) => id === photo.checkinId && poses.includes(photo.pose));
}

const byDate = (a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
const refuse = error => ({ok: false, error});

export function checkBackup(json) {
  if (!isObject(json) || json.app !== "next-rep") return refuse("This file is not a Next Rep backup.");
  if (isNumber(json.version, 2, Infinity)) return refuse("This backup is from a newer version of the app. Update the app first.");
  // Backups from before the weekly plan check have no record of it.
  const state = isObject(json.state) ? {tuning: {on: true, checkedOn: null, log: []}, ...json.state} : json.state;
  const {photos} = json;
  const broken = refuse("The backup file is damaged or incomplete. Your data on this phone has not changed.");
  if (json.version !== 1 || !isObject(state) || state.version !== 1) return broken;
  if (!Object.entries(STATE_CHECKS).every(([key, check]) => check(state[key]))) return broken;
  if (!isList(photos, 3000, photo => isPhoto(photo, state.checkins))) return broken;
  if (!noRepeats(photos.map(({checkinId, pose}) => `${checkinId}/${pose}`))) return broken;

  // Only known parts are kept, in the order the app relies on.
  const known = Object.fromEntries(Object.keys(STATE_CHECKS).map(key => [key, state[key]]));
  return {
    ok: true,
    state: {
      version: 1,
      ...known,
      nextDay: state.nextDay % state.plan.days.length,
      sessions: [...state.sessions].sort(byDate),
      weights: [...state.weights].sort(byDate),
      checkins: [...state.checkins].sort(byDate)
    },
    photos: photos.map(({checkinId, pose, dataUrl}) => ({checkinId, pose, dataUrl}))
  };
}
