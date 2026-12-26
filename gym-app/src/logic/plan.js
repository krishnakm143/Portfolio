import {candidates, exercise, fitsEquipment} from "./exercises.js";
import {dayLoad, mainMuscle} from "./muscles.js";
import {estimatedStart} from "./progress.js";

const COMPOUND = ["squat", "hinge", "push_h", "push_v", "pull_h", "pull_v", "lunge"];

// Slots are in order of importance: new lifters get the first five, everyone else all six.
// "+back" asks for the version that also trains the back, so pull days get rear delts.
const FULL_A = ["squat", "push_h", "pull_h", "core", "biceps", "hinge"];
const FULL_B = ["hinge", "push_v", "pull_v", "lunge", "triceps", "core"];
const FULL_C = ["squat", "push_h", "pull_v", "core", "delt_iso", "lunge"];
const UPPER_A = ["push_h", "pull_h", "push_v", "pull_v", "biceps", "triceps"];
const UPPER_B = ["push_v", "pull_v", "push_h", "pull_h", "triceps", "biceps"];
const LOWER_A = ["squat", "hinge", "lunge", "calf", "core", "squat"];
const LOWER_B = ["hinge", "squat", "lunge", "calf", "core", "hinge"];
const PUSH = ["push_h", "push_v", "chest_iso", "delt_iso", "triceps", "triceps"];
const PULL = ["pull_v", "pull_h", "biceps", "delt_iso+back", "core", "biceps"];

const SPLITS = {
  2: [["Full Body A", FULL_A], ["Full Body B", FULL_B]],
  3: [["Full Body A", FULL_A], ["Full Body B", FULL_B], ["Full Body C", FULL_C]],
  4: [["Upper A", UPPER_A], ["Lower A", LOWER_A], ["Upper B", UPPER_B], ["Lower B", LOWER_B]],
  5: [["Upper", UPPER_A], ["Lower", LOWER_A], ["Push", PUSH], ["Pull", PULL], ["Legs", LOWER_B]],
  6: [["Push A", PUSH], ["Pull A", PULL], ["Legs A", LOWER_A], ["Push B", PUSH], ["Pull B", PULL], ["Legs B", LOWER_B]]
};

const SETS = {new: {big: 3, small: 2}, some: {big: 3, small: 3}, regular: {big: 4, small: 3}};
const REPS = {strength: {big: 5, small: 8}, muscle: {big: 10, small: 10}, fat_loss: {big: 12, small: 12}};
const SECONDS = {new: 20, some: 30, regular: 45};
// Breaks of more than a minute keep a little more muscle. More than a minute and a half only helps strength.
const REST = {strength: 180, muscle: 90, fat_loss: 90};
const SMALL_REST = 75;
export const MAX_SETS = 6;

export function tooMuch(item, profile) {
  if (item.kind === "barbell" && estimatedStart(item, profile) < 20) return true;
  return Boolean(item.hard) && profile.experience === "new";
}

function pick(slot, used, profile) {
  const [pattern, extra] = slot.split("+");
  const repeat = used.some(item => item.pattern === pattern);
  const free = candidates(pattern, profile.equipment).filter(item => !used.includes(item));
  const goalLift = exercise(profile.liftGoal?.exerciseId);
  if (free.includes(goalLift)) return goalLift;
  const fitting = free.filter(item => !tooMuch(item, profile));
  return fitting.find(item => extra && item.muscles.includes(extra))
    ?? fitting.find(item => repeat && item.small)
    ?? fitting[0] ?? free[0];
}

export const isBig = item => COMPOUND.includes(item.pattern) && !item.small;
const rank = item => isBig(item) ? 0 : item.pattern === "core" ? 2 : 1;

// Also for swaps: a held plank and a counted crunch need different numbers.
export function planItem(exerciseId, {goal, experience}) {
  const item = exercise(exerciseId);
  const size = isBig(item) ? "big" : "small";
  // Five reps only make sense when weight can be added to make them heavy.
  const reps = item.kind === "bodyweight" ? Math.max(REPS[goal][size], 8) : REPS[goal][size];
  return {
    exerciseId,
    sets: SETS[experience][size],
    reps: item.kind === "timed" ? SECONDS[experience] : reps,
    rest: isBig(item) ? REST[goal] : SMALL_REST
  };
}

// About ten sets a week make a muscle grow well. Arms, calves and stomach get theirs from the plan as it is.
const GROW = ["chest", "back", "quads", "hams", "shoulders"];
const GROW_SETS = 10;
const MOST = {some: {sets: 4, day: 20}, regular: {sets: 5, day: 22}};

function fillUp(plan, {goal, experience}) {
  const most = MOST[experience];
  if (goal !== "muscle" || !most) return plan;
  const total = ({items}) => items.reduce((sum, {sets}) => sum + sets, 0);
  const week = muscle => plan.days.reduce((sum, day) => sum + (dayLoad(day)[muscle] ?? 0), 0);
  // On a full day a small exercise gives a set away, when its muscle has more than enough.
  const spare = ({items}) => items.find(({exerciseId, sets}) => sets > 2 && !isBig(exercise(exerciseId)) && week(mainMuscle(exerciseId)) > GROW_SETS + 1);
  for (const muscle of GROW) {
    while (week(muscle) < GROW_SETS) {
      const open = plan.days.flatMap(day => day.items.filter(({exerciseId, sets}) => mainMuscle(exerciseId) === muscle && sets < most.sets).map(item => ({day, item})))
        .filter(({day}) => total(day) < most.day || spare(day)).sort((a, b) => a.item.sets - b.item.sets);
      if (!open.length) break;
      const [{day, item}] = open;
      if (total(day) >= most.day) spare(day).sets -= 1;
      item.sets += 1;
    }
  }
  return plan;
}

export function buildPlan(profile) {
  const count = profile.experience === "new" ? 5 : 6;
  return fillUp({
    days: SPLITS[profile.daysPerWeek].map(([name, slots]) => {
      const used = [];
      for (const slot of slots.slice(0, count)) {
        const item = pick(slot, used, profile);
        if (item) used.push(item);
      }
      // Big lifts while fresh, core last so it is not tired during them.
      return {name, items: used.sort((a, b) => rank(a) - rank(b)).map(item => planItem(item.id, profile))};
    })
  }, profile);
}

// The lifts a strength goal can be set for: every plan trains them.
export function canBeLiftGoal(item, equipment) {
  return Boolean(item) && isBig(item) && fitsEquipment(item, equipment);
}

export function addSets(plan, muscle, n) {
  const days = plan.days.map(day => ({...day, items: day.items.map(item => ({...item}))}));
  const matching = days.flatMap(day => day.items).filter(item => exercise(item.exerciseId)?.muscles[0] === muscle);
  const changed = [];
  for (let i = 0; i < n; i++) {
    const open = matching.filter(item => item.sets < MAX_SETS);
    if (!open.length) break;
    const lowest = open.reduce((least, item) => item.sets < least.sets ? item : least);
    lowest.sets += 1;
    if (!changed.includes(lowest.exerciseId)) changed.push(lowest.exerciseId);
  }
  return {plan: {...plan, days}, changed};
}
