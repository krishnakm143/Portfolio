import {addDays, daysBetween} from "./dates.js";
import {candidates, exercise, hasWeight} from "./exercises.js";
import {isBig, MAX_SETS, planItem, tooMuch} from "./plan.js";
import {attempt} from "./progress.js";

// Once a week the app reads the workouts and improves the plan itself. Every change says why and can be undone.
const EVERY = 7;
const REST_FROM_CHANGE = 56;
const MOST_CHANGES = 3;
const MOST_DAY_SETS = 22;

const share = session => {
  const sets = session.items.flatMap(item => item.sets);
  return sets.filter(set => set.done).length / Math.max(1, sets.length);
};
const tries = (sessions, id) => sessions.map(session => attempt(session, id, hasWeight(exercise(id)))).filter(Boolean);
const daySets = day => day.items.reduce((sum, item) => sum + item.sets, 0);
const nameOf = id => exercise(id).name;

function places(plan, id) {
  return plan.days.flatMap((day, index) => day.items.filter(item => item.exerciseId === id).map(({sets}) => ({day: index, exerciseId: id, sets})));
}

const addTo = (plan, {day, exerciseId}, n) => ({
  ...plan,
  days: plan.days.map((other, index) => index !== day ? other : {
    ...other, items: other.items.map(item => item.exerciseId === exerciseId ? {...item, sets: Math.min(MAX_SETS, Math.max(1, item.sets + n))} : item)
  })
});

// `sets` stays as it was. A day never gets the same exercise twice.
const replace = (plan, {day, exerciseId, sets}, to, profile) => ({
  ...plan,
  days: plan.days.map((other, index) => index !== day || other.items.some(item => item.exerciseId === to) ? other : {
    ...other, items: other.items.map(item => item.exerciseId === exerciseId ? {...planItem(to, profile), sets} : item)
  })
});

export function applyChange(plan, {kind, items, to}, profile) {
  return items.reduce((now, item) => kind === "swap" ? replace(now, item, to, profile) : addTo(now, item, kind === "add" ? 1 : -1), plan);
}

// The other way around. An exercise that is no longer in the plan is left alone.
export function undoChange(plan, {kind, items, to}, profile) {
  return items.reduce((now, item) => kind === "swap" ? replace(now, {...item, exerciseId: to}, item.exerciseId, profile) : addTo(now, item, kind === "add" ? -1 : 1), plan);
}

export function nextCheckOn({tuning, profile}) {
  return addDays(tuning.checkedOn ?? profile.createdOn, EVERY);
}

// The changes for this week, or null when it is not time to look yet.
export function reviewPlan(state, today) {
  const {tuning, profile, sessions, active} = state;
  if (!tuning.on || !profile || active || today < nextCheckOn(state)) return null;
  const since = tuning.checkedOn ?? profile.createdOn;
  if (sessions.filter(({date}) => date >= since).length < 2) return null;

  let plan = state.plan;
  const changes = [];
  const recent = tuning.log.filter(({date}) => daysBetween(date, today) < REST_FROM_CHANGE);
  const touched = new Set(recent.flatMap(entry => entry.changes.flatMap(({items, to}) => [...items.map(item => item.exerciseId), to])));
  const make = change => {
    changes.push(change);
    plan = applyChange(plan, change, profile);
    for (const {exerciseId} of change.items) touched.add(exerciseId);
  };
  const isGoal = id => profile.liftGoal?.exerciseId === id;
  const ids = [...new Set(plan.days.flatMap(day => day.items.map(item => item.exerciseId)))];

  // An extra set that did not help goes away again.
  for (const {date, changes: old, undone} of recent) {
    if (undone) continue;
    for (const {kind, items: [item]} of old) {
      if (kind !== "add" || changes.length >= MOST_CHANGES) continue;
      const cut = tuning.log.some(other => other.date > date && other.changes.some(change => change.kind === "cut" && change.items.some(({exerciseId}) => exerciseId === item.exerciseId)));
      const after = tries(sessions.filter(session => session.date >= date), item.exerciseId).slice(-2);
      const still = plan.days[item.day]?.items.some(({exerciseId, sets}) => exerciseId === item.exerciseId && sets > 1);
      if (!cut && still && after.length === 2 && after.every(({success}) => !success)) {
        make({kind: "cut", items: [item], why: `The extra set of ${nameOf(item.exerciseId)} was too much. You missed your reps twice.`});
      }
    }
  }

  // Workouts that often stay unfinished are too long.
  const lately = sessions.slice(-4);
  const tired = lately.length === 4 && lately.filter(session => share(session) < 0.75).length >= 3;
  if (tired && changes.length < MOST_CHANGES) {
    const small = plan.days.flatMap((day, index) => day.items.filter(item => item.sets > 2 && !isBig(exercise(item.exerciseId)) && !touched.has(item.exerciseId)).map(({exerciseId}) => ({day: index, exerciseId})));
    if (small.length) make({kind: "cut", items: small, why: "You often leave workouts unfinished, so the smaller exercises get one set less."});
  }

  // A lift that has not moved for three workouts gets a fresh exercise for the same muscles.
  for (const id of ids) {
    if (changes.length >= MOST_CHANGES || changes.some(({kind}) => kind === "swap")) break;
    if (touched.has(id) || isGoal(id)) continue;
    const last = tries(sessions, id).slice(-3);
    if (last.length < 3 || last.some(({success}) => success) || last[2].base > last[0].base) continue;
    const move = exercise(id);
    const to = candidates(move.pattern, profile.equipment)
      .find(other => !ids.includes(other.id) && !touched.has(other.id) && isBig(other) === isBig(move) && !tooMuch(other, profile));
    if (to) make({kind: "swap", items: places(plan, id), to: to.id, why: `${move.name} has been stuck for 3 workouts. A new exercise for the same muscles gets you moving again.`});
  }

  // Everything done, on schedule, three times in a row: ready for a little more.
  const onTime = sessions.filter(({date}) => daysBetween(date, today) < 14).length >= Math.min(3, profile.daysPerWeek * 2 - 1);
  if (!tired && onTime && !profile.condition && changes.length < MOST_CHANGES) {
    const cap = profile.experience === "new" || profile.goal === "fat_loss" ? 4 : MAX_SETS;
    const strong = plan.days.flatMap((day, index) => daySets(day) >= MOST_DAY_SETS ? [] : day.items.filter(item => item.sets < cap && !touched.has(item.exerciseId)).map(item => ({day: index, ...item})))
      .filter(({exerciseId}) => {
        const last = tries(sessions, exerciseId).slice(-3);
        return last.length === 3 && last.every(({success}) => success);
      })
      .sort((a, b) => isGoal(b.exerciseId) - isGoal(a.exerciseId) || a.sets - b.sets)[0];
    if (strong) make({kind: "add", items: [{day: strong.day, exerciseId: strong.exerciseId}], why: `You finished every set of ${nameOf(strong.exerciseId)} 3 times in a row. One more set will build more.`});
  }
  return {plan, changes};
}

export function tunePlan(state, today) {
  const review = reviewPlan(state, today);
  if (!review) return state;
  const {plan, changes} = review;
  const entry = {date: today, changes, seen: changes.length === 0, undone: false};
  return {...state, plan, tuning: {...state.tuning, checkedOn: today, log: [...state.tuning.log.filter(({date}) => date !== today), entry]}};
}

const editEntry = (state, date, change) => ({...state, tuning: {...state.tuning, log: state.tuning.log.map(entry => entry.date === date ? {...entry, ...change} : entry)}});

export const keepTune = (state, date) => editEntry(state, date, {seen: true});

export function undoTune(state, date) {
  const entry = state.tuning.log.find(item => item.date === date);
  if (!entry || entry.undone) return state;
  const plan = [...entry.changes].reverse().reduce((now, change) => undoChange(now, change, state.profile), state.plan);
  return editEntry({...state, plan}, date, {seen: true, undone: true});
}

export function tellChange({kind, items, to}) {
  const [{exerciseId}] = items;
  if (kind === "swap") return `${nameOf(to)} instead of ${nameOf(exerciseId)}`;
  if (kind === "add") return `One more set of ${nameOf(exerciseId)}`;
  return items.length === 1 ? `One set less of ${nameOf(exerciseId)}` : `One set less of ${items.length} smaller exercises`;
}
