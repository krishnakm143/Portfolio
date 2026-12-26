import {describe, expect, it} from "vitest";
import {addDays} from "../src/logic/dates.js";
import {exercise} from "../src/logic/exercises.js";
import {dayLoad, levelsOf, minutesOf, sessionFacts, sessionLoad, weekLoad} from "../src/logic/muscles.js";
import {buildPlan} from "../src/logic/plan.js";
import {keepTune, nextCheckOn, reviewPlan, tellChange, tunePlan, undoTune} from "../src/logic/tune.js";

const TODAY = "2026-12-26";
const PROFILE = {
  goal: "muscle", age: 28, sex: "male", heightCm: 175, startKg: 72, goalKg: 78, activity: "sitting", experience: "some",
  daysPerWeek: 3, equipment: "gym", condition: false, doctorOk: false, liftGoal: null, createdOn: "2026-11-20"
};
const stateOf = (more = {}, profile = {}) => {
  const full = {...PROFILE, ...profile};
  return {profile: full, plan: buildPlan(full), active: null, sessions: [], tuning: {on: true, checkedOn: null, log: []}, ...more};
};

// `how` gives for each exercise: "done", "missed" (some reps short) or "left" (sets not done).
function session(state, ago, dayIndex, how) {
  const items = state.plan.days[dayIndex].items.map(({exerciseId, sets, reps, rest}) => {
    const result = how(exerciseId);
    const weight = exercise(exerciseId).kind === "bodyweight" || exercise(exerciseId).kind === "timed" ? null : 40;
    return {exerciseId, rest, target: {weight, reps, sets}, sets: Array.from({length: sets}, (_, i) => ({weight, reps: result === "missed" ? reps - 2 : reps, done: result !== "left" || i === 0}))};
  });
  return {id: `s${ago}`, date: addDays(TODAY, -ago), dayName: "Day", items};
}
// Three rounds of the plan, the last workout yesterday.
function trained(state, how) {
  const days = state.plan.days.length;
  return {...state, sessions: Array.from({length: days * 3}, (_, i) => session(state, 1 + 2 * (days * 3 - 1 - i), i % days, how))};
}
const setsOf = (plan, day, id) => plan.days[day].items.find(item => item.exerciseId === id)?.sets;

describe("weekly plan check", () => {
  it("waits a week, for two workouts, and while a workout is running", () => {
    const state = trained(stateOf(), () => "done");
    expect(reviewPlan(state, TODAY)).not.toBeNull();
    expect(reviewPlan({...state, tuning: {...state.tuning, checkedOn: addDays(TODAY, -6)}}, TODAY)).toBeNull();
    expect(reviewPlan({...state, tuning: {...state.tuning, checkedOn: addDays(TODAY, -7)}}, TODAY)).not.toBeNull();
    expect(reviewPlan({...state, sessions: state.sessions.slice(0, 1)}, TODAY)).toBeNull();
    expect(reviewPlan({...state, active: {}}, TODAY)).toBeNull();
    expect(reviewPlan({...state, tuning: {...state.tuning, on: false}}, TODAY)).toBeNull();
    expect(nextCheckOn(state)).toBe("2026-11-27");
  });

  it("adds one set to one exercise when everything is done", () => {
    const state = trained(stateOf(), () => "done");
    const {plan, changes} = reviewPlan(state, TODAY);
    expect(changes).toHaveLength(1);
    const [{kind, items: [{day, exerciseId}], why}] = changes;
    expect(kind).toBe("add");
    expect(why).toContain(exercise(exerciseId).name);
    expect(setsOf(plan, day, exerciseId)).toBe(setsOf(state.plan, day, exerciseId) + 1);
  });

  it("adds nothing with a medical condition", () => {
    const state = trained(stateOf({}, {condition: true}), () => "done");
    expect(reviewPlan(state, TODAY).changes).toEqual([]);
  });

  it("swaps one lift that is stuck, keeps its sets, and never the goal lift", () => {
    const stuck = "bench-press";
    const state = trained(stateOf(), id => id === stuck ? "missed" : "done");
    const {plan, changes} = reviewPlan(state, TODAY);
    const swap = changes.find(({kind}) => kind === "swap");
    expect(swap.items[0].exerciseId).toBe(stuck);
    expect(exercise(swap.to).pattern).toBe(exercise(stuck).pattern);
    expect(plan.days.flatMap(day => day.items).some(({exerciseId}) => exerciseId === stuck)).toBe(false);
    for (const {day, sets} of swap.items) expect(setsOf(plan, day, swap.to)).toBe(sets);

    const goal = trained(stateOf({}, {goal: "strength", goalKg: null, liftGoal: {exerciseId: stuck, target: 100}}), id => id === stuck ? "missed" : "done");
    expect(reviewPlan(goal, TODAY).changes.some(({kind}) => kind === "swap")).toBe(false);
  });

  it("makes long workouts shorter, but only the small exercises", () => {
    const state = trained(stateOf(), () => "left");
    const {plan, changes: [cut]} = reviewPlan(state, TODAY);
    expect(cut.kind).toBe("cut");
    for (const {day, exerciseId} of cut.items) {
      expect(setsOf(plan, day, exerciseId)).toBe(setsOf(state.plan, day, exerciseId) - 1);
      expect(["squat", "hinge", "push_h", "push_v", "pull_h", "pull_v", "lunge"].includes(exercise(exerciseId).pattern) && !exercise(exerciseId).small).toBe(false);
    }
  });

  it("writes a log, and undo brings the old plan back", () => {
    for (const how of [() => "done", () => "left", id => id === "bench-press" ? "missed" : "done"]) {
      const state = trained(stateOf(), how);
      const after = tunePlan(state, TODAY);
      expect(after.tuning).toMatchObject({checkedOn: TODAY, log: [{date: TODAY, seen: false, undone: false}]});
      expect(after.plan).not.toEqual(state.plan);
      expect(tunePlan(after, TODAY)).toBe(after);
      expect(keepTune(after, TODAY).tuning.log[0].seen).toBe(true);
      const back = undoTune(after, TODAY);
      expect(back.plan).toEqual(state.plan);
      expect(back.tuning.log[0]).toMatchObject({seen: true, undone: true});
      expect(undoTune(back, TODAY)).toBe(back);
      for (const change of after.tuning.log[0].changes) expect(tellChange(change)).toMatch(/set|instead/);
    }
  });

  it("does not make a change again soon after it was undone", () => {
    const state = trained(stateOf(), () => "done");
    const undone = undoTune(tunePlan(state, TODAY), TODAY);
    const later = addDays(TODAY, 7);
    const more = {...undone, sessions: undone.sessions.map(item => ({...item, date: addDays(item.date, 7)}))};
    const ids = entry => entry.changes.flatMap(({items}) => items.map(({exerciseId}) => exerciseId));
    const [before] = ids(undone.tuning.log[0]);
    expect(ids(reviewPlan(more, later))).not.toContain(before);
  });

  it("takes an extra set away again when it did not help", () => {
    const first = tunePlan(trained(stateOf(), () => "done"), addDays(TODAY, -14));
    const [{items: [{day, exerciseId}]}] = first.tuning.log[0]?.changes ?? [];
    const state = trained(first, id => id === exerciseId ? "missed" : "done");
    const cut = reviewPlan(state, TODAY).changes[0];
    expect(cut).toMatchObject({kind: "cut", items: [{day, exerciseId}]});
  });

  it("says when the plan is fine", () => {
    const state = trained(stateOf({}, {condition: true}), () => "done");
    expect(tunePlan(state, TODAY).tuning.log).toEqual([{date: TODAY, changes: [], seen: true, undone: false}]);
    expect(tunePlan(state, TODAY).plan).toEqual(state.plan);
  });
});

describe("muscle load", () => {
  const day = {items: [{exerciseId: "bench-press", sets: 4, rest: 90}]};

  it("counts the main muscle fully and helpers half", () => {
    const load = dayLoad(day);
    expect(load.chest).toBe(4);
    expect(Object.values(load).filter(sets => sets === 2).length).toBeGreaterThan(0);
  });

  it("counts only done sets of the last seven days", () => {
    const sessions = [7, 6, 0].map(ago => ({date: addDays(TODAY, -ago), items: [{exerciseId: "bench-press", sets: [{done: true}, {done: false}]}]}));
    expect(weekLoad(sessions, TODAY).chest).toBe(2);
    expect(weekLoad([], TODAY)).toEqual({});
  });

  it("sums up a finished workout, holds not counted as reps", () => {
    const set = (reps, done = true) => ({reps, done, weight: null});
    const session = {startedAt: "2026-12-26T06:00:00Z", finishedAt: "2026-12-26T06:41:20Z", items: [
      {exerciseId: "push-up", sets: [set(12), set(10), set(10, false)]}, {exerciseId: "plank", sets: [set(30)]}, {exerciseId: "barbell-squat", sets: [set(5, false)]}
    ]};
    expect(sessionFacts(session)).toEqual({minutes: 41, sets: 3, reps: 22});
    expect(sessionFacts({...session, finishedAt: "2026-12-27T06:00:00Z"}).minutes).toBe(null);
    expect(sessionLoad(session)).toMatchObject({chest: 2, abs: 1, quads: 0});
  });

  it("turns sets into light from 0 to 1", () => {
    expect(levelsOf({chest: 20, back: 0, abs: 10}, 20)).toEqual({chest: 1, abs: expect.closeTo(0.65)});
  });

  it("guesses the time in steps of five minutes", () => {
    expect(minutesOf([])).toBe(5);
    expect(minutesOf(day.items)).toBe(10);
  });
});
