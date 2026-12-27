import {afterEach, describe, expect, it} from "vitest";
import {nextCheckinIn, photoStats, pickComparisons} from "../src/logic/checkin.js";
import {addDays, dayKey, daysBetween, isDayKey, weekStart} from "../src/logic/dates.js";
import {EXERCISES, candidates, exercise, hasSides, inEachHand, platesPerSide} from "../src/logic/exercises.js";
import {figureOf} from "../src/logic/figure.js";
import {FOODS, searchFoods} from "../src/logic/foods.js";
import {eta, goalPath, trend} from "../src/logic/goal.js";
import {reviewCalories, targets} from "../src/logic/nutrition.js";
import {dayLoad} from "../src/logic/muscles.js";
import {addSets, buildPlan, planItem} from "../src/logic/plan.js";
import {estimatedStart, finishSession, prescribe, startSession, startingWeight} from "../src/logic/progress.js";
import {bests, liftSeries, newRecords, oneRepMax} from "../src/logic/records.js";
import {streak} from "../src/logic/streak.js";
import {checkBackup, checkProfile, num} from "../src/logic/validate.js";

const TODAY = "2026-12-26";
const MAN = {
  goal: "muscle", age: 30, sex: "male", heightCm: 175, startKg: 80, goalKg: 85, activity: "sitting", experience: "some",
  daysPerWeek: 4, equipment: "gym", condition: false, doctorOk: false, liftGoal: null, createdOn: "2026-10-01"
};
const CUTTING = {...MAN, goal: "fat_loss", goalKg: 72};
const NEW_WOMAN = {...MAN, goal: "fat_loss", sex: "female", age: 25, heightCm: 150, startKg: 45, goalKg: 42, experience: "new", daysPerWeek: 3};
const BIG_MAN = {...CUTTING, age: 35, heightCm: 178, startKg: 130, goalKg: 100, experience: "new", daysPerWeek: 3};
const STRONG = {...MAN, goal: "strength", goalKg: null, liftGoal: {exerciseId: "bench-press", target: 100}};

const item = (exerciseId, reps = 10, sets = 3) => ({exerciseId, sets, reps, rest: 90});
// reps: one number per set, null for a set that was not done. weight: one number, or one per set.
function workout(date, exerciseId, weight, reps, target = {}) {
  const weights = Array.isArray(weight) ? weight : reps.map(() => weight);
  return {
    id: `s-${date}`, date, dayName: "Upper A", startedAt: `${date}T06:00:00.000Z`, finishedAt: `${date}T07:00:00.000Z`,
    items: [{
      exerciseId, rest: 90,
      target: {weight: weights[0], reps: 10, sets: reps.length, ...target},
      sets: reps.map((count, i) => ({weight: weights[i], reps: count ?? 10, done: count !== null}))
    }]
  };
}
const next = (planned, sessions, today = TODAY, profile = MAN) => prescribe(planned, sessions, profile, today);
// One weigh-in every `every` days for three weeks, ending today.
const weighIns = (endKg, perWeek, every = 3, today = TODAY) => Array.from({length: Math.floor(20 / every) + 1}, (_, i) => i * every).reverse()
  .map(ago => ({date: addDays(today, -ago), kg: Number((endKg - perWeek * ago / 7).toFixed(2))}));
const stateOf = (profile, more = {}) => ({
  version: 1, profile, plan: profile && buildPlan(profile), nextDay: 0, active: null, sessions: [], weights: [], food: {},
  calories: {kcal: 2050, setOn: "2026-12-01", history: []}, checkins: [],
  tuning: {on: true, checkedOn: null, log: []}, settings: {accessCode: "", consentOn: null}, ...more
});

describe("dates", () => {
  const zone = process.env.TZ;
  afterEach(() => { zone === undefined ? delete process.env.TZ : process.env.TZ = zone; });

  it("uses the local calendar day", () => {
    const moment = new Date("2026-12-31T20:00:00Z");
    process.env.TZ = "Asia/Kolkata";
    expect(dayKey(moment)).toBe("2027-01-01");
    process.env.TZ = "America/Los_Angeles";
    expect(dayKey(moment)).toBe("2026-12-31");
    expect(dayKey(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });

  it("counts across months, years, leap days and clock changes", () => {
    for (const tz of ["Asia/Kolkata", "America/Los_Angeles"]) {
      process.env.TZ = tz;
      expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
      expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
      expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
      expect(addDays("2027-02-28", 1)).toBe("2027-03-01");
      expect(addDays("2026-03-07", 2)).toBe("2026-03-09");
      expect(daysBetween("2026-10-31", "2026-11-02")).toBe(2);
      expect(daysBetween("2026-12-26", "2027-01-02")).toBe(7);
      expect(daysBetween("2027-01-02", "2026-12-26")).toBe(-7);
    }
  });

  it("starts weeks on Monday", () => {
    expect(weekStart("2026-12-21")).toBe("2026-12-21");
    expect(weekStart("2026-12-27")).toBe("2026-12-21");
    expect(weekStart("2027-01-01")).toBe("2026-12-28");
  });

  it("knows a real day key", () => {
    expect(isDayKey("2026-12-26")).toBe(true);
    for (const wrong of ["2026-02-30", "2026-13-01", "26-12-2026", "2026-1-1", "", null, 20261226]) expect(isDayKey(wrong)).toBe(false);
  });
});

describe("exercises", () => {
  const steps = {dumbbell: 2.5, machine: 5, bodyweight: 1, timed: 5};
  const lower = ["squat", "hinge", "lunge", "calf"];

  it("is a complete list with unique ids and the right steps", () => {
    expect(new Set(EXERCISES.map(({id}) => id)).size).toBe(EXERCISES.length);
    expect(new Set(EXERCISES.map(({name}) => name)).size).toBe(EXERCISES.length);
    for (const {id, kind, pattern, step, muscles, cue, start} of EXERCISES) {
      expect(step, id).toBe(kind === "barbell" ? (lower.includes(pattern) ? 5 : 2.5) : steps[kind]);
      expect(muscles.every(muscle => ["chest", "back", "shoulders", "arms", "legs", "glutes", "core"].includes(muscle)), id).toBe(true);
      expect(cue.length, id).toBeGreaterThan(10);
      expect(cue).not.toContain("—");
      expect(start > 0, id).toBe(!["bodyweight", "timed"].includes(kind));
    }
  });

  it("offers a swap for every pattern at every equipment level", () => {
    for (const pattern of new Set(EXERCISES.map(entry => entry.pattern))) {
      for (const equipment of ["gym", "dumbbells", "none"]) {
        expect(candidates(pattern, equipment).length, `${pattern} ${equipment}`).toBeGreaterThan(pattern === "calf" && equipment === "none" ? 0 : 1);
      }
    }
  });

  it("only offers what the equipment allows, best first", () => {
    expect(candidates("squat", "gym")[0].id).toBe("barbell-squat");
    expect(candidates("squat", "dumbbells")[0].id).toBe("goblet-squat");
    expect(candidates("squat", "none")[0].id).toBe("bodyweight-squat");
    expect(candidates("push_h", "dumbbells").map(({id}) => id)).not.toContain("dumbbell-bench-press");
    expect(candidates("pull_v", "none").map(({id}) => id)).not.toContain("pull-up");
    expect(exercise("nope")).toBeUndefined();
  });

  it("works out the plates for one side", () => {
    expect(platesPerSide(20)).toEqual([]);
    expect(platesPerSide(22.5)).toEqual([1.25]);
    expect(platesPerSide(60)).toEqual([20]);
    expect(platesPerSide(72.5)).toEqual([25, 1.25]);
    expect(platesPerSide(97.5)).toEqual([25, 10, 2.5, 1.25]);
    expect(platesPerSide(180)).toEqual([25, 25, 25, 5]);
    expect(platesPerSide(10)).toEqual([]);
    expect(platesPerSide(null)).toEqual([]);
  });
});

describe("plan", () => {
  const all = [];
  for (const goal of ["fat_loss", "muscle", "strength"]) {
    for (const experience of ["new", "some", "regular"]) {
      for (const equipment of ["gym", "dumbbells", "none"]) {
        for (const daysPerWeek of [2, 3, 4, 5, 6]) {
          for (const body of [MAN, NEW_WOMAN, BIG_MAN]) all.push({...body, goal, experience, equipment, daysPerWeek, liftGoal: null});
        }
      }
    }
  }
  const label = ({goal, experience, equipment, daysPerWeek, startKg}) => `${goal} ${experience} ${equipment} ${daysPerWeek} ${startKg}`;
  const patterns = day => day.items.map(({exerciseId}) => exercise(exerciseId).pattern);

  it("uses the right split for the days", () => {
    const names = daysPerWeek => buildPlan({...MAN, daysPerWeek}).days.map(({name}) => name);
    expect(names(2)).toEqual(["Full Body A", "Full Body B"]);
    expect(names(3)).toEqual(["Full Body A", "Full Body B", "Full Body C"]);
    expect(names(4)).toEqual(["Upper A", "Lower A", "Upper B", "Lower B"]);
    expect(names(5)).toEqual(["Upper", "Lower", "Push", "Pull", "Legs"]);
    expect(names(6)).toEqual(["Push A", "Pull A", "Legs A", "Push B", "Pull B", "Legs B"]);
  });

  it("gives a full, sensible day without repeats to everyone", () => {
    const allowed = {
      Upper: ["push_h", "push_v", "pull_h", "pull_v", "biceps", "triceps", "delt_iso", "chest_iso"],
      Lower: ["squat", "hinge", "lunge", "calf", "core"],
      Legs: ["squat", "hinge", "lunge", "calf", "core"],
      Push: ["push_h", "push_v", "chest_iso", "delt_iso", "triceps"],
      Pull: ["pull_h", "pull_v", "biceps", "delt_iso", "core"]
    };
    for (const profile of all) {
      for (const day of buildPlan(profile).days) {
        const where = `${label(profile)} ${day.name}`;
        const ids = day.items.map(({exerciseId}) => exerciseId);
        const found = patterns(day);
        expect(new Set(ids).size, where).toBe(ids.length);
        expect(ids.length, where).toBe(profile.experience === "new" ? 5 : 6);
        const kind = day.name.split(" ")[0];
        if (kind === "Full") {
          for (const group of [/squat|hinge|lunge/, /push/, /pull/]) expect(found.some(pattern => group.test(pattern)), where).toBe(true);
        } else {
          expect(found.every(pattern => allowed[kind].includes(pattern)), `${where} ${found}`).toBe(true);
        }
        for (const {exerciseId, sets, reps, rest} of day.items) {
          const move = exercise(exerciseId);
          expect(candidates(move.pattern, profile.equipment), where).toContain(move);
          expect(sets >= 2 && sets <= 5, where).toBe(true);
          expect(reps >= 5 && rest >= 60, where).toBe(true);
          if (move.kind === "barbell") expect(estimatedStart(move, profile), where).toBeGreaterThanOrEqual(20);
        }
      }
    }
  });

  it("trains every big pattern and every muscle in the week", () => {
    for (const profile of all) {
      const {days} = buildPlan(profile);
      const found = new Set(days.flatMap(patterns));
      for (const pattern of ["squat", "hinge", "push_h", "push_v", "pull_h", "pull_v", "lunge", "core"]) expect(found, label(profile)).toContain(pattern);
      for (const muscle of ["chest", "back", "shoulders", "arms", "legs", "glutes", "core"]) {
        expect(addSets({days}, muscle, 2).changed.length, `${label(profile)} ${muscle}`).toBeGreaterThan(0);
      }
    }
  });

  it("puts big lifts first and core last", () => {
    expect(buildPlan({...MAN, daysPerWeek: 3}).days[0].items.map(({exerciseId}) => exerciseId))
      .toEqual(["barbell-squat", "bench-press", "barbell-row", "romanian-deadlift", "barbell-curl", "plank"]);
  });

  it("sets reps, rest and sets by goal and experience", () => {
    const bench = profile => buildPlan(profile).days[0].items.find(({exerciseId}) => exerciseId === "bench-press");
    expect(bench(MAN)).toMatchObject({exerciseId: "bench-press", reps: 10, rest: 90});
    expect(bench(CUTTING)).toEqual({exerciseId: "bench-press", sets: 3, reps: 12, rest: 90});
    expect(bench({...STRONG, experience: "regular"})).toEqual({exerciseId: "bench-press", sets: 4, reps: 5, rest: 180});
    expect(planItem("dumbbell-curl", STRONG)).toEqual({exerciseId: "dumbbell-curl", sets: 3, reps: 8, rest: 75});
    expect(planItem("plank", {...MAN, experience: "new"})).toEqual({exerciseId: "plank", sets: 2, reps: 20, rest: 75});
    expect(planItem("push-up", STRONG).reps).toBe(8);
  });

  it("gives a growing muscle about ten sets a week, and beginners less", () => {
    const week = profile => {
      const sum = {};
      const {days} = buildPlan(profile);
      for (const day of days) for (const [muscle, sets] of Object.entries(dayLoad(day))) sum[muscle] = (sum[muscle] ?? 0) + sets;
      return {sum, most: Math.max(...days.map(({items}) => items.reduce((total, {sets}) => total + sets, 0)))};
    };
    const grown = week({...MAN, goal: "muscle", experience: "regular", equipment: "gym", daysPerWeek: 4});
    for (const muscle of ["chest", "back", "quads", "hams", "shoulders"]) expect(grown.sum[muscle], muscle).toBeGreaterThanOrEqual(10);
    expect(grown.most).toBeLessThanOrEqual(22);
    expect(week({...MAN, goal: "muscle", experience: "new", equipment: "gym", daysPerWeek: 4}).sum.chest).toBe(6);
  });

  it("gives a light new lifter no barbell that is too heavy and no hard bodyweight moves", () => {
    const ids = buildPlan({...NEW_WOMAN, daysPerWeek: 4}).days.flatMap(({items}) => items.map(({exerciseId}) => exerciseId));
    expect(ids.filter(id => exercise(id).kind === "barbell")).toEqual([]);
    expect(ids).toContain("dumbbell-bench-press");
    const home = buildPlan({...NEW_WOMAN, equipment: "none"}).days.flatMap(({items}) => items.map(({exerciseId}) => exerciseId));
    expect(home).toContain("incline-push-up");
    expect(home).not.toContain("push-up");
  });

  it("always trains the lift of a strength goal", () => {
    const ids = buildPlan({...STRONG, liftGoal: {exerciseId: "deadlift", target: 150}}).days.flatMap(({items}) => items.map(({exerciseId}) => exerciseId));
    expect(ids).toContain("deadlift");
  });

  it("adds sets where the muscle is the main one, spread out and never past 6", () => {
    const plan = {days: [
      {name: "A", items: [item("bench-press", 10, 3), item("barbell-row", 10, 3)]},
      {name: "B", items: [item("bench-press", 10, 3), item("pec-deck", 10, 4)]}
    ]};
    const copy = structuredClone(plan);
    const two = addSets(plan, "chest", 2);
    expect(two.plan.days.map(({items}) => items.map(({sets}) => sets))).toEqual([[4, 3], [4, 4]]);
    expect(two.changed).toEqual(["bench-press"]);
    expect(plan).toEqual(copy);
    expect(addSets(plan, "chest", 50).plan.days.map(({items}) => items.map(({sets}) => sets))).toEqual([[6, 3], [6, 6]]);
    expect(addSets(plan, "glutes", 2)).toEqual({plan, changed: []});
    expect(addSets(plan, "chest", 0).changed).toEqual([]);
  });
});

describe("starting weight", () => {
  const start = (id, profile) => startingWeight(exercise(id), profile);

  it("is light, on the step, and grows with experience", () => {
    expect(start("bench-press", {...MAN, experience: "new"})).toBe(27.5);
    expect(start("bench-press", MAN)).toBe(42.5);
    expect(start("bench-press", {...MAN, experience: "regular"})).toBe(57.5);
    expect(start("barbell-squat", {...MAN, experience: "new"})).toBe(35);
  });

  it("never goes under what exists in a gym", () => {
    expect(start("bench-press", NEW_WOMAN)).toBe(20);
    expect(start("lateral-raise", NEW_WOMAN)).toBe(2.5);
    expect(start("face-pull", NEW_WOMAN)).toBe(5);
    expect(start("plank", NEW_WOMAN)).toBeNull();
    expect(start("push-up", NEW_WOMAN)).toBeNull();
  });

  it("does not load a 130 kg beginner for his body fat", () => {
    expect(start("bench-press", BIG_MAN)).toBe(27.5);
    expect(start("barbell-squat", BIG_MAN)).toBe(35);
  });
});

describe("prescribe", () => {
  const bench = item("bench-press");

  it("starts careful the first time", () => {
    expect(next(bench, [])).toEqual({weight: 42.5, reps: 10, sets: 3, why: "First time, so we start light"});
    expect(next(item("plank", 30), [])).toMatchObject({weight: null, reps: 30});
  });

  it("adds a step after every rep was done", () => {
    expect(next(bench, [workout("2026-12-23", "bench-press", 60, [10, 10, 10])]))
      .toEqual({weight: 62.5, reps: 10, sets: 3, why: "All reps done last time, so +2.5 kg"});
    expect(next(item("barbell-squat"), [workout("2026-12-23", "barbell-squat", 80, [10, 12, 10])]).weight).toBe(85);
    expect(next(item("leg-press"), [workout("2026-12-23", "leg-press", 100, [10, 10, 10])]).weight).toBe(105);
    expect(next(item("dumbbell-curl"), [workout("2026-12-23", "dumbbell-curl", 7.5, [10, 10, 10])]).weight).toBe(10);
  });

  it("stays after one miss, whether reps or a whole set were missing", () => {
    expect(next(bench, [workout("2026-12-23", "bench-press", 60, [10, 10, 7])]).weight).toBe(60);
    expect(next(bench, [workout("2026-12-23", "bench-press", 60, [10, 10, null])]).weight).toBe(60);
    expect(next(bench, [workout("2026-12-20", "bench-press", 57.5, [10, 9, 8]), workout("2026-12-23", "bench-press", 60, [10, 10, 7])]).weight).toBe(60);
  });

  it("drops 10% after two misses in a row at one weight, rounded down", () => {
    const missed = [workout("2026-12-20", "bench-press", 60, [10, 9, 8]), workout("2026-12-23", "bench-press", 60, [10, 10, 7])];
    expect(next(bench, missed)).toMatchObject({weight: 52.5, why: "Missed reps twice, so 7.5 kg lighter, then we build up again"});
    expect(next(item("deadlift"), missed.map(session => ({...session, items: [{...session.items[0], exerciseId: "deadlift"}]}))).weight).toBe(50);
  });

  it("does not count a miss before a success", () => {
    const sessions = [
      workout("2026-12-18", "bench-press", 60, [10, 9, 8]),
      workout("2026-12-20", "bench-press", 60, [10, 10, 10]),
      workout("2026-12-23", "bench-press", 60, [10, 10, 7])
    ];
    expect(next(bench, sessions).weight).toBe(60);
  });

  it("never drops below an empty bar or the lightest dumbbell", () => {
    const missed = (id, kg) => [workout("2026-12-20", id, kg, [8, 8, 8]), workout("2026-12-23", id, kg, [8, 8, 8])];
    expect(next(bench, missed("bench-press", 20))).toMatchObject({weight: 20, why: "This is the lightest weight, so finish your reps here"});
    expect(next(item("lateral-raise"), missed("lateral-raise", 2.5)).weight).toBe(2.5);
  });

  it("comes back 10% lower after a long break, even after a perfect workout", () => {
    const sessions = [workout("2026-10-26", "bench-press", 80, [10, 10, 10])];
    expect(next(bench, sessions)).toMatchObject({weight: 70, why: "Back after 61 days, so we start 10 kg lighter"});
    expect(next(bench, sessions, "2026-11-16").weight).toBe(82.5);
    expect(next(bench, sessions, "2026-11-17").weight).toBe(70);
    expect(next(item("push-up"), [workout("2026-10-26", "push-up", null, [20, 20, 20], {reps: 20})]).reps).toBe(18);
    expect(next(item("plank", 30), [workout("2026-10-26", "plank", null, [60, 60, 60], {reps: 60})]).reps).toBe(50);
  });

  it("goes by the weight that was really lifted", () => {
    expect(next(bench, [workout("2026-12-23", "bench-press", [60, 60, 50], [10, 10, 10])]))
      .toMatchObject({weight: 52.5, why: "All reps done last time at 50 kg, so +2.5 kg"});
    expect(next(bench, [workout("2026-12-23", "bench-press", 65, [10, 10, 10], {weight: 60})]).weight).toBe(67.5);
    expect(next(bench, [workout("2026-12-23", "bench-press", [60, 60, 20], [10, 10, null])]).weight).toBe(60);
  });

  it("ignores a workout where the exercise was not done", () => {
    const sessions = [workout("2026-12-20", "bench-press", 60, [10, 10, 10]), workout("2026-12-23", "bench-press", 62.5, [null, null, null])];
    expect(next(bench, sessions).weight).toBe(62.5);
    expect(next(item("barbell-row"), sessions).why).toContain("First time");
  });

  it("moves reps and seconds when there is no weight", () => {
    const pushups = (date, target, reps) => workout(date, "push-up", null, reps, {reps: target});
    expect(next(item("push-up"), [pushups("2026-12-23", 10, [10, 10, 10])])).toEqual({weight: null, reps: 11, sets: 3, why: "All reps done last time, so +1 rep"});
    expect(next(item("push-up"), [pushups("2026-12-23", 10, [15, 14, 13])]).reps).toBe(14);
    expect(next(item("push-up"), [pushups("2026-12-23", 12, [12, 10, 6])]).reps).toBe(12);
    expect(next(item("push-up"), [pushups("2026-12-20", 12, [12, 10, 6]), pushups("2026-12-23", 12, [12, 11, 8])]).reps).toBe(10);
    expect(next(item("push-up"), [pushups("2026-12-20", 3, [2, 2, 1]), pushups("2026-12-23", 3, [2, 2, 2])]).reps).toBe(3);
    expect(next(item("push-up"), [pushups("2026-12-23", 25, [25, 25, 25])]).reps).toBe(25);
    const plank = (target, reps) => [workout("2026-12-23", "plank", null, reps, {reps: target})];
    expect(next(item("plank", 30), plank(30, [30, 30, 30]))).toMatchObject({weight: null, reps: 35});
    expect(next(item("plank", 30), plank(90, [90, 90, 90])).reps).toBe(90);
  });

  it("lightens the bar when the goal changes to more reps", () => {
    const heavy = [workout("2026-12-23", "bench-press", 100, [5, 5, 5], {reps: 5})];
    expect(next(item("bench-press", 12), heavy).weight).toBe(82.5);
    expect(next(item("bench-press", 5), heavy).weight).toBe(102.5);
  });
});

describe("workout start and finish", () => {
  const now = "2026-12-26T06:00:00.000Z";
  const later = "2026-12-26T07:00:00.000Z";

  it("starts the next day with everything filled in", () => {
    const state = stateOf(MAN, {nextDay: 1});
    const session = startSession(state, TODAY, now);
    expect(session).toMatchObject({date: TODAY, dayName: "Lower A", startedAt: now, finishedAt: null});
    expect(session.items[0]).toEqual({
      exerciseId: "barbell-squat", target: {weight: 55, reps: 10, sets: 3}, rest: 90,
      sets: Array(3).fill({weight: 55, reps: 10, done: false})
    });
    expect(startSession({...state, nextDay: 9}, TODAY, now).dayName).toBe("Lower A");
    expect(startSession({...state, active: session}, TODAY, later)).toBe(session);
  });

  it("saves a workout and moves to the next day, back to the first after the last", () => {
    const state = stateOf(MAN, {nextDay: 3});
    const active = startSession(state, TODAY, now);
    active.items[0].sets[0].done = true;
    const after = finishSession({...state, active}, later);
    expect(after.active).toBeNull();
    expect(after.nextDay).toBe(0);
    expect(after.sessions).toEqual([{...active, finishedAt: later}]);
    expect(state.sessions).toEqual([]);
  });

  it("drops an empty workout without moving on", () => {
    const state = stateOf(MAN, {nextDay: 2});
    const after = finishSession({...state, active: startSession(state, TODAY, now)}, later);
    expect(after).toEqual({...state, active: null});
    expect(finishSession(state, later)).toBe(state);
  });
});

describe("targets", () => {
  it("cuts for fat loss and adds for muscle and strength", () => {
    expect(targets(CUTTING, 80)).toEqual({kcal: 2050, protein: 160, maintenance: 2550, ratePerWeek: -0.48, note: null});
    expect(targets(MAN, 80)).toEqual({kcal: 2800, protein: 145, maintenance: 2550, ratePerWeek: 0.2, note: null});
    expect(targets(STRONG, 80)).toMatchObject({kcal: 2650, protein: 145, note: null});
  });

  it("keeps the deficit under 25% and protein sane for a heavy man", () => {
    const heavy = targets(BIG_MAN, 130);
    expect(heavy).toMatchObject({kcal: 2450, maintenance: 3250, protein: 160});
    expect(heavy.ratePerWeek).toBeCloseTo(-0.734, 2);
    expect(heavy.note).toContain("25%");
  });

  it("does not go under the calorie floor", () => {
    const small = {...NEW_WOMAN, age: 50, startKg: 50, goalKg: 45, daysPerWeek: 2};
    expect(targets(small, 50)).toMatchObject({kcal: 1200, maintenance: 1450});
    expect(targets(small, 50).ratePerWeek).toBeCloseTo(-0.225, 2);
    expect(targets(small, 50).note).toContain("1200");
    expect(targets({...small, sex: "skip"}, 50).kcal).toBe(1350);
    expect(targets({...small, sex: "male", age: 80}, 50)).toMatchObject({kcal: 1500, ratePerWeek: 0});
  });

  it("holds maintenance for minors, open health problems and low weight", () => {
    for (const goal of ["fat_loss", "muscle", "strength"]) {
      expect(targets({...CUTTING, goal, age: 17}, 80)).toMatchObject({kcal: 2650, ratePerWeek: 0, note: expect.stringContaining("18")});
      expect(targets({...CUTTING, goal, condition: true}, 80)).toMatchObject({kcal: 2550, ratePerWeek: 0, note: expect.stringContaining("doctor")});
    }
    expect(targets({...CUTTING, condition: true, doctorOk: true}, 80).kcal).toBe(2050);
    const {protein} = targets(CUTTING, 80);
    expect(targets({...CUTTING, condition: true}, 80).protein).toBeLessThan(protein / 2);
    expect(targets({...CUTTING, condition: true, doctorOk: true}, 80).protein).toBe(protein);
    expect(targets({...CUTTING, age: 18}, 80).ratePerWeek).toBe(-0.48);
    expect(targets({...CUTTING, goalKg: 45}, 56)).toMatchObject({ratePerWeek: 0, note: expect.stringContaining("height")});
  });

  it("stops the cut or the bulk at the goal weight", () => {
    expect(targets(CUTTING, 72)).toMatchObject({ratePerWeek: 0, note: expect.stringContaining("goal weight")});
    expect(targets(MAN, 85).ratePerWeek).toBe(0);
  });

  it("keeps every fat loss target inside the caps", () => {
    for (const sex of ["male", "female", "skip"]) {
      for (let kg = 45; kg <= 200; kg += 7) {
        for (const heightCm of [145, 160, 175, 190]) {
          for (const age of [18, 40, 70]) {
            const profile = {...CUTTING, sex, heightCm, age, goalKg: 30};
            const {kcal, maintenance, ratePerWeek, note} = targets(profile, kg);
            const bmr = 10 * kg + 6.25 * heightCm - 5 * age + {male: 5, female: -161, skip: -78}[sex];
            expect(kcal % 50).toBe(0);
            expect(kcal).toBeGreaterThanOrEqual({male: 1500, female: 1200, skip: 1350}[sex]);
            if (ratePerWeek < 0) expect(kcal).toBeGreaterThanOrEqual(bmr * 1.47 * 0.75 - 0.001);
            expect(-ratePerWeek).toBeLessThanOrEqual(kg * 0.01);
            expect(maintenance > 0 && (note === null || note.length > 0)).toBe(true);
          }
        }
      }
    }
  });
});

describe("weekly calorie review", () => {
  const review = (profile, perWeek, more = {}) => reviewCalories(stateOf(profile, {weights: weighIns(80, perWeek), ...more}), TODAY);

  it("closes half of the gap, and says why", () => {
    const slow = review(CUTTING, -0.2);
    expect(slow).toMatchObject({kcal: 1950, delta: -100});
    expect(slow.why).toContain("dropping 0.2 kg a week");
    expect(review(CUTTING, -0.9)).toMatchObject({kcal: 2250, delta: 200});
    expect(review(MAN, 0, {calories: {kcal: 2800, setOn: "2026-12-01", history: []}})).toMatchObject({kcal: 2900, delta: 100});
    expect(review(MAN, 0.6, {calories: {kcal: 2800, setOn: "2026-12-01", history: []}})).toMatchObject({kcal: 2600, delta: -200});
  });

  it("moves at most 200 and leaves a good pace alone", () => {
    expect(review(CUTTING, 0.8)).toMatchObject({delta: -100, kcal: 1950});
    expect(review(CUTTING, 0.8, {calories: {kcal: 2400, setOn: "2026-12-01", history: []}})).toMatchObject({delta: -200, kcal: 2200});
    expect(review(CUTTING, -0.48)).toBeNull();
  });

  it("does not cut past the caps", () => {
    expect(review(CUTTING, 0, {calories: {kcal: 1950, setOn: "2026-12-01", history: []}})).toBeNull();
    const small = {...NEW_WOMAN, age: 50, startKg: 50, goalKg: 45, daysPerWeek: 2};
    expect(reviewCalories(stateOf(small, {weights: weighIns(50, 0), calories: {kcal: 1200, setOn: "2026-12-01", history: []}}), TODAY)).toBeNull();
  });

  it("waits 7 days and for enough weigh-ins", () => {
    expect(review(CUTTING, 0, {calories: {kcal: 2050, setOn: "2026-12-20", history: []}})).toBeNull();
    expect(review(CUTTING, 0, {calories: {kcal: 2050, setOn: "2026-12-19", history: []}})).not.toBeNull();
    expect(review(CUTTING, 0, {weights: weighIns(80, 0).slice(-3)})).toBeNull();
    expect(review(CUTTING, 0, {weights: weighIns(80, 0, 1).slice(-9)})).toBeNull();
    expect(review(CUTTING, 0, {weights: weighIns(80, 0, 3, "2026-11-20")})).toBeNull();
    expect(review(CUTTING, 0, {calories: {kcal: 0, setOn: null, history: []}})).toBeNull();
    expect(reviewCalories(stateOf(null), TODAY)).toBeNull();
  });

  it("works for someone who logs twice a week", () => {
    const weights = ["2026-12-07", "2026-12-10", "2026-12-14", "2026-12-17", "2026-12-21", "2026-12-24"].map(date => ({date, kg: 80}));
    expect(reviewCalories(stateOf(CUTTING, {weights}), TODAY).delta).toBeLessThan(0);
  });

  it("never cuts for a minor or an open health problem, and lifts an old cut step by step", () => {
    const minor = {...CUTTING, age: 16};
    expect(review(minor, 0.5, {calories: {kcal: 2650, setOn: "2026-12-01", history: []}})).toBeNull();
    expect(review({...CUTTING, condition: true}, 0.5, {weights: []})).toMatchObject({kcal: 2250, delta: 200});
  });
});

describe("trend and goal date", () => {
  it("smooths over a week and finds the speed", () => {
    const {points, kgPerWeek} = trend([{date: "2026-12-01", kg: 80}, {date: "2026-12-04", kg: 81}, {date: "2026-12-10", kg: 79}, {date: "2026-12-15", kg: 78}], "2026-12-16");
    expect(points).toEqual([{date: "2026-12-01", kg: 80}, {date: "2026-12-04", kg: 80.5}, {date: "2026-12-10", kg: 80}, {date: "2026-12-15", kg: 78.5}]);
    expect(kgPerWeek).toBeLessThan(0);
    expect(trend(weighIns(80, -0.5), TODAY).kgPerWeek).toBe(-0.5);
    expect(trend([], TODAY)).toEqual({points: [], kgPerWeek: null});
    expect(trend([{date: TODAY, kg: 80}], TODAY).kgPerWeek).toBeNull();
  });

  it("uses the plan until there is a trend", () => {
    expect(eta(stateOf(CUTTING, {weights: [{date: TODAY, kg: 80}]}), TODAY)).toEqual({date: "2027-04-22", weeks: 17, basis: "plan"});
    expect(eta(stateOf({...MAN, goalKg: 82}), TODAY)).toEqual({date: "2027-03-06", weeks: 10, basis: "plan"});
  });

  it("uses the real speed for loss and gain", () => {
    // The last week averages 80.21, so 8.21 kg are left at 0.5 kg a week.
    expect(eta(stateOf(CUTTING, {weights: weighIns(80, -0.5)}), TODAY)).toEqual({date: "2027-04-20", weeks: 17, basis: "trend"});
    expect(eta(stateOf(MAN, {weights: weighIns(80, 0.25)}), TODAY)).toMatchObject({basis: "trend", weeks: 21});
  });

  it("does not promise a crash diet date", () => {
    expect(eta(stateOf(CUTTING, {weights: weighIns(80, -2)}), TODAY).weeks).toBe(11);
  });

  it("says so when the weight stands still, goes the wrong way, or the goal is too far", () => {
    expect(eta(stateOf(CUTTING, {weights: weighIns(80, 0.4)}), TODAY).problem).toContain("is going up");
    expect(eta(stateOf(MAN, {weights: weighIns(80, -0.4)}), TODAY).problem).toContain("is going down");
    expect(eta(stateOf(CUTTING, {weights: weighIns(80, 0)}), TODAY).problem).toContain("has stopped moving");
    expect(eta(stateOf(CUTTING, {weights: weighIns(80, -0.06)}), TODAY).problem).toContain("two years");
    expect(eta(stateOf({...CUTTING, age: 16}, {weights: weighIns(80, -0.5)}), TODAY).problem).toContain("18");
  });

  it("knows when it is done", () => {
    expect(eta(stateOf(CUTTING, {weights: [{date: TODAY, kg: 71.5}]}), TODAY)).toEqual({done: true});
    expect(eta(stateOf(MAN, {weights: [{date: TODAY, kg: 85}]}), TODAY)).toEqual({done: true});
  });

  it("follows the lift for a strength goal", () => {
    const lifts = weights => weights.map((kg, i) => workout(addDays(TODAY, -7 * (weights.length - 1 - i)), "bench-press", kg, [5, 5, 5], {reps: 5}));
    // 80 kg for 5 is 93.3 for one rep, and it grew 2.9 a week.
    expect(eta(stateOf(STRONG, {sessions: lifts([72.5, 75, 77.5, 80])}), TODAY)).toEqual({date: "2027-01-12", weeks: 3, basis: "trend"});
    expect(eta(stateOf(STRONG, {sessions: lifts([90])}), TODAY)).toEqual({done: true});
    expect(eta(stateOf(STRONG, {sessions: lifts([80, 80, 80, 80])}), TODAY).problem).toContain("has stopped moving");
    expect(eta(stateOf(STRONG, {sessions: lifts([80, 77.5, 75, 72.5])}), TODAY).problem).toContain("going down");
    expect(eta(stateOf(STRONG), TODAY)).toMatchObject({basis: "plan", weeks: 41});
    expect(eta(stateOf(STRONG, {sessions: lifts([80])}), TODAY)).toEqual({date: "2027-02-02", weeks: 6, basis: "plan"});
    expect(eta(stateOf({...STRONG, liftGoal: null}), TODAY).problem).toContain("goal");
    const pushups = {...STRONG, equipment: "none", liftGoal: {exerciseId: "push-up", target: 20}};
    expect(eta(stateOf(pushups, {sessions: [workout("2026-12-24", "push-up", null, [15, 12, 12])]}), TODAY)).toEqual({date: "2027-03-06", weeks: 10, basis: "plan"});
  });

  it("measures the way from the start to the goal", () => {
    expect(goalPath(stateOf(CUTTING, {weights: [{date: TODAY, kg: 76}]}))).toEqual({from: 80, now: 76, to: 72, unit: "kg"});
    expect(goalPath(stateOf({...MAN, goalKg: 80}))).toBe(null);
    const sessions = [72.5, 75, 70].map((kg, i) => workout(addDays(TODAY, -7 * (2 - i)), "bench-press", kg, [5, 5, 5], {reps: 5}));
    const {from, now, to} = goalPath(stateOf(STRONG, {sessions}));
    expect(now).toBeGreaterThan(from);
    expect(to).toBe(100);
    expect(goalPath(stateOf(STRONG))).toBe(null);
  });
});

describe("streak", () => {
  const on = (...dates) => dates.map(date => ({date}));

  it("counts full weeks and does not break on the current one", () => {
    const sessions = on("2026-12-08", "2026-12-10", "2026-12-14", "2026-12-20", "2026-12-22");
    expect(streak(sessions, 2, TODAY)).toEqual({weeks: 2, thisWeek: 1});
    expect(streak([...sessions, {date: "2026-12-25"}], 2, TODAY)).toEqual({weeks: 3, thisWeek: 2});
  });

  it("breaks on a short week and runs over new year", () => {
    expect(streak(on("2026-12-08", "2026-12-10", "2026-12-15", "2026-12-22", "2026-12-23"), 2, TODAY)).toEqual({weeks: 1, thisWeek: 2});
    expect(streak(on("2026-12-28", "2027-01-03"), 2, "2027-01-05")).toEqual({weeks: 1, thisWeek: 0});
    expect(streak([], 3, TODAY)).toEqual({weeks: 0, thisWeek: 0});
  });

  it("counts two workouts on one day once", () => {
    expect(streak(on("2026-12-22", "2026-12-22"), 2, TODAY)).toEqual({weeks: 0, thisWeek: 1});
  });
});

describe("records", () => {
  it("estimates one rep max", () => {
    expect(oneRepMax(100, 1)).toBe(100);
    expect(oneRepMax(100, 5)).toBeCloseTo(116.67, 2);
    expect(oneRepMax(50, 12)).toBe(70);
    expect(oneRepMax(50, 30)).toBe(70);
    expect(oneRepMax(50, 0)).toBe(0);
  });

  it("finds the best set, only from sets that were done", () => {
    const sessions = [
      workout("2026-12-01", "bench-press", [60, 62.5, 100], [10, 8, null]),
      workout("2026-12-08", "bench-press", 60, [10, 10, 10]),
      workout("2026-12-09", "push-up", null, [12, 15, 9]),
      workout("2026-12-10", "plank", null, [40, 45, 30])
    ];
    expect(bests(sessions)).toEqual({
      "bench-press": {value: 80, unit: "kg", date: "2026-12-01", set: {weight: 60, reps: 10}},
      "push-up": {value: 15, unit: "reps", date: "2026-12-09", set: {weight: null, reps: 15}},
      "plank": {value: 45, unit: "sec", date: "2026-12-10", set: {weight: null, reps: 45}}
    });
    expect(liftSeries(sessions, "bench-press")).toEqual([{date: "2026-12-01", value: 80}, {date: "2026-12-08", value: 80}]);
  });

  it("reports a record only when something was beaten", () => {
    const earlier = [workout("2026-12-01", "bench-press", 60, [10, 10])];
    expect(newRecords(workout("2026-12-08", "bench-press", 62.5, [10, 10]), earlier)).toEqual([{exerciseId: "bench-press", value: 83.3, unit: "kg"}]);
    expect(newRecords(workout("2026-12-08", "bench-press", 60, [10, 10]), earlier)).toEqual([]);
    expect(newRecords(workout("2026-12-08", "barbell-row", 60, [10]), earlier)).toEqual([]);
  });
});

describe("check-ins", () => {
  const checkin = (id, date) => ({id, date, poses: ["front"], result: null, resultError: null, applied: false});

  it("is due every 7 days", () => {
    expect(nextCheckinIn([], TODAY)).toBe(0);
    expect(nextCheckinIn([checkin("a", TODAY)], TODAY)).toBe(7);
    expect(nextCheckinIn([checkin("a", "2026-12-20")], TODAY)).toBe(1);
    expect(nextCheckinIn([checkin("a", "2026-12-19")], TODAY)).toBe(0);
    expect(nextCheckinIn([checkin("a", "2026-10-01")], TODAY)).toBe(0);
  });

  it("compares with the last, a month ago and the first, without repeats", () => {
    const now = checkin("now", TODAY);
    const pick = checkins => pickComparisons([...checkins, now], now).map(({checkin: {id}, when}) => [id, when]);
    const weekly = [70, 63, 35, 28, 21, 14, 7].map(ago => checkin(`d${ago}`, addDays(TODAY, -ago)));
    expect(pick(weekly)).toEqual([["d7", "last"], ["d28", "month"], ["d70", "first"]]);
    expect(pick([])).toEqual([]);
    expect(pick([checkin("d7", addDays(TODAY, -7))])).toEqual([["d7", "last"]]);
    expect(pick([checkin("d28", addDays(TODAY, -28)), checkin("d7", addDays(TODAY, -7))])).toEqual([["d7", "last"], ["d28", "month"]]);
    expect(pick([checkin("d43", addDays(TODAY, -43)), checkin("d20", addDays(TODAY, -20)), checkin("d7", addDays(TODAY, -7))])).toEqual([["d7", "last"], ["d43", "first"]]);
    expect(pick([checkin("d42", addDays(TODAY, -42)), checkin("d21", addDays(TODAY, -21))])).toEqual([["d21", "last"], ["d42", "month"]]);
  });

  it("puts numbers next to the photos", () => {
    const state = stateOf(CUTTING, {
      checkins: [checkin("a", "2026-11-28"), checkin("b", TODAY)],
      weights: [{date: "2026-11-28", kg: 82}, {date: TODAY, kg: 80}],
      sessions: [
        workout("2026-11-20", "bench-press", 40, [10]),
        ...["2026-11-30", "2026-12-07", "2026-12-14", "2026-12-21"].map((date, i) => workout(date, "bench-press", 60 + i * 2.5, [10])),
        workout("2026-12-22", "plank", null, [30])
      ]
    });
    expect(photoStats(state, state.checkins[1])).toEqual({
      weeks: 4, weightChange: -2, liftChanges: [{name: "Barbell Bench Press", change: "+10 kg"}], goal: "fat_loss", workoutsPerWeek: 1.3
    });
    expect(photoStats(stateOf(MAN, {checkins: [checkin("a", TODAY)]}), checkin("a", TODAY))).toEqual({weeks: 0, weightChange: null, liftChanges: [], goal: "muscle", workoutsPerWeek: 0});
  });
});

describe("num", () => {
  it("reads what people type", () => {
    for (const [text, value] of [["72,5", 72.5], ["72.5", 72.5], [" 72,5 ", 72.5], ["7 2", 72], ["1,200", 1200], ["1,234.5", 1234.5], ["1,00,000", 100000], ["0,125", 0.125], [".5", 0.5], ["72.", 72], ["-3", -3], [80, 80]]) {
      expect(num(text), text).toBe(value);
    }
  });

  it("gives null for everything else", () => {
    for (const text of ["", "  ", "abc", "72kg", "7.2.5", "1e5", "-", ",", null, undefined, NaN, Infinity, {}, []]) expect(num(text)).toBeNull();
  });
});

describe("checkProfile", () => {
  const typed = {...CUTTING, age: "30", heightCm: "175", startKg: "80,5", goalKg: " 72 "};
  const errorsOf = change => checkProfile({...typed, ...change}).errors;

  it("turns a typed draft into a profile", () => {
    expect(checkProfile(typed)).toEqual({errors: {}, profile: {...CUTTING, startKg: 80.5}});
    expect(checkProfile({...typed, goal: "strength", liftGoal: {exerciseId: "bench-press", target: "82,5"}}).profile)
      .toMatchObject({goalKg: null, liftGoal: {exerciseId: "bench-press", target: 82.5}});
    expect(checkProfile({...typed, liftGoal: {exerciseId: "bench-press", target: "80"}}).profile.liftGoal).toBeNull();
    expect(checkProfile({...typed, doctorOk: true}).profile.doctorOk).toBe(false);
  });

  it("asks for everything that is missing", () => {
    const {errors, profile} = checkProfile({});
    expect(profile).toBeNull();
    expect(Object.keys(errors).sort()).toEqual(["activity", "age", "daysPerWeek", "equipment", "experience", "goal", "heightCm", "sex", "startKg"]);
    expect(Object.values(errors).every(text => text.length > 5 && !text.includes("—"))).toBe(true);
  });

  it("holds the ranges", () => {
    for (const [field, bad, good] of [["age", ["13", "91", ""], ["14", "90"]], ["heightCm", ["119", "231", "abc"], ["120", "230"]], ["startKg", ["29", "301"], ["300"]], ["daysPerWeek", [1, 7, "3"], [2, 6]]]) {
      for (const value of bad) expect(errorsOf({[field]: value}), `${field} ${value}`).toHaveProperty(field);
      for (const value of good) expect(errorsOf({[field]: value}), `${field} ${value}`).not.toHaveProperty(field);
    }
  });

  it("refuses a goal weight that is unsafe or in the wrong direction", () => {
    expect(errorsOf({goalKg: "81"}).goalKg).toContain("must be lower");
    expect(errorsOf({goalKg: "80,5"}).goalKg).toContain("must be lower");
    expect(errorsOf({goalKg: ""}).goalKg).toContain("30 to 300");
    expect(errorsOf({goalKg: "56"}).goalKg).toContain("57 kg");
    expect(errorsOf({goalKg: "57"})).toEqual({});
    expect(errorsOf({goal: "muscle", goalKg: "78"}).goalKg).toContain("must be higher");
    expect(errorsOf({goal: "muscle", startKg: "50", goalKg: "55"}).goalKg).toContain("57 kg");
    expect(errorsOf({startKg: "55", goalKg: "52"}).goal).toContain("already light");
  });

  it("needs a lift that fits for strength, and still gives the rest of the profile", () => {
    const strong = {goal: "strength", goalKg: ""};
    const open = checkProfile({...typed, ...strong, liftGoal: null});
    expect(Object.keys(open.errors)).toEqual(["liftGoal"]);
    expect(open.profile).toMatchObject({goal: "strength", liftGoal: null});
    expect(errorsOf({...strong, liftGoal: {exerciseId: "bench-press", target: ""}}).liftGoal).toContain("kg");
    expect(errorsOf({...strong, equipment: "none", liftGoal: {exerciseId: "bench-press", target: "80"}}).liftGoal).toContain("equipment");
    expect(errorsOf({...strong, liftGoal: {exerciseId: "nope", target: "80"}})).toHaveProperty("liftGoal");
    expect(errorsOf({...strong, equipment: "none", liftGoal: {exerciseId: "push-up", target: "30"}})).toEqual({});
  });
});

describe("checkBackup", () => {
  const JPEG = "data:image/jpeg;base64,/9j/4AAQ";
  function backup() {
    const state = stateOf(CUTTING, {
      nextDay: 1,
      sessions: [workout("2026-12-20", "bench-press", 60, [10, 9, null]), workout("2026-12-22", "plank", null, [30, 30, 20])],
      weights: [{date: "2026-12-20", kg: 80.4}, {date: "2026-12-24", kg: 80}],
      food: {"2026-12-24": [{id: "x1", name: "Roti", kcal: 110, protein: 3}]},
      calories: {kcal: 2050, setOn: "2026-12-20", history: [{date: "2026-12-20", kcal: 2050, delta: -100, why: "Weight has stopped"}]},
      checkins: [
        {id: "c1", date: "2026-12-12", poses: ["front", "side"], result: null, resultError: null, applied: false},
        {id: "c2", date: "2026-12-19", poses: ["front"], resultError: null, applied: true, result: {
          status: "ok", message: "All good.", areas: [{area: "waist", change: "same", note: "Same"}], suggestion: {muscle: "chest", sets: 1, why: "A little more."}, tip: "Sleep.", left: 1
        }}
      ],
      settings: {accessCode: "", consentOn: "2026-12-12"}
    });
    state.active = startSession(state, TODAY, "2026-12-26T06:00:00.000Z");
    const photos = [["c1", "front"], ["c1", "side"], ["c2", "front"]].map(([checkinId, pose]) => ({checkinId, pose, dataUrl: JPEG}));
    return JSON.parse(JSON.stringify({app: "next-rep", version: 1, exportedOn: TODAY, state, photos}));
  }
  const broken = change => {
    const json = backup();
    change(json, json.state);
    return checkBackup(json);
  };

  it("takes back what the app exported", () => {
    const json = backup();
    expect(checkBackup(json)).toEqual({ok: true, state: json.state, photos: json.photos});
  });

  it("takes back who shows the exercises, and refuses a figure that does not exist", () => {
    expect(broken((json, state) => { state.settings.figure = "woman"; })).toMatchObject({ok: true, state: {settings: {figure: "woman"}}});
    for (const figure of ["robot", "toString", 5, null]) expect(broken((json, state) => { state.settings.figure = figure; }).ok, String(figure)).toBe(false);
  });

  it("shows the exercises with the figure the person picked, or the one that fits their answer", () => {
    const profile = sex => ({settings: {}, profile: {sex}});
    expect([figureOf(profile("male")), figureOf(profile("female")), figureOf({settings: {}, profile: null})]).toEqual(["man", "woman", "man"]);
    expect(figureOf({settings: {figure: "man"}, profile: {sex: "female"}})).toBe("man");
    expect(figureOf({settings: {figure: "toString"}, profile: {sex: "female"}})).toBe("woman");
  });

  it("takes back a backup from before the weekly plan check", () => {
    const read = broken((json, state) => { delete state.tuning; });
    expect(read.state.tuning).toEqual({on: true, checkedOn: null, log: []});
  });

  it("refuses a broken weekly plan check", () => {
    const item = {day: 0, exerciseId: "bench-press", sets: 3};
    const entry = {date: "2026-12-20", seen: true, undone: false, changes: [{kind: "swap", items: [item], to: "chest-press", why: "Stuck"}]};
    expect(broken((json, state) => { state.tuning.log = [entry]; }).ok).toBe(true);
    for (const bad of [null, {}, {on: 1, checkedOn: null, log: []}, {on: true, checkedOn: "x", log: []},
      {on: true, checkedOn: null, log: [entry, entry]},
      {on: true, checkedOn: null, log: [{...entry, changes: [{...entry.changes[0], to: "nope"}]}]},
      {on: true, checkedOn: null, log: [{...entry, changes: [{...entry.changes[0], items: [{day: 0, exerciseId: "bench-press"}]}]}]},
      {on: true, checkedOn: null, log: [{...entry, changes: [{kind: "add", items: [{day: 9, exerciseId: "bench-press"}], why: "x"}]}]}
    ]) expect(broken((json, state) => { state.tuning = bad; }).ok).toBe(false);
  });

  it("puts lists in date order", () => {
    const read = broken((json, state) => { state.sessions.reverse(); state.weights.reverse(); state.checkins.reverse(); });
    expect(read.state).toEqual(backup().state);
  });

  it("refuses files from elsewhere without throwing", () => {
    for (const json of [null, undefined, 5, "text", [], {}, {app: "other"}, {app: "next-rep"}, {app: "next-rep", version: 1}, {app: "next-rep", version: 1, state: [], photos: []}]) {
      expect(checkBackup(json)).toEqual({ok: false, error: expect.any(String)});
    }
    expect(broken(json => { json.version = 2; }).error).toContain("newer version");
  });

  it("refuses when any part is missing or has the wrong type", () => {
    expect(broken(json => { delete json.photos; }).ok).toBe(false);
    for (const key of Object.keys(backup().state)) {
      // Backups from before the weekly plan check have no record of it.
      expect(broken((json, state) => { delete state[key]; }).ok, key).toBe(key === "tuning");
      for (const value of ["text", -1, [1], {a: 1}, [null], [{}], true]) expect(broken((json, state) => { state[key] = value; }).ok, `${key} ${JSON.stringify(value)}`).toBe(false);
    }
  });

  it("survives any single value being replaced", () => {
    const paths = [];
    const walk = (value, path) => {
      if (path.length) paths.push(path);
      if (value && typeof value === "object") for (const key of Object.keys(value)) walk(value[key], [...path, key]);
    };
    walk(backup(), []);
    for (const path of paths) {
      for (const value of [null, {}, [], "x", 1e9, -5, true]) {
        const json = backup();
        path.slice(0, -1).reduce((at, key) => at[key], json)[path.at(-1)] = value;
        expect(typeof checkBackup(json).ok, path.join(".")).toBe("boolean");
      }
    }
  });

  it("refuses unknown exercises and impossible numbers", () => {
    const changes = [
      (json, state) => { state.plan.days[0].items[0].exerciseId = "nope"; },
      (json, state) => { state.sessions[0].items[0].exerciseId = "constructor"; },
      (json, state) => { state.active.items[0].exerciseId = "nope"; },
      (json, state) => { state.sessions[0].items[0].sets[0].weight = null; },
      (json, state) => { state.sessions[0].items[0].sets[0].weight = 99999; },
      (json, state) => { state.sessions[0].date = "2026-02-31"; },
      (json, state) => { state.weights[0].kg = "80"; },
      (json, state) => { state.weights[1].date = state.weights[0].date; },
      (json, state) => { state.profile.startKg = "80"; },
      (json, state) => { state.profile.goalKg = 40; },
      (json, state) => { state.food["2026-12-24"][0].name = {a: 1}; },
      (json, state) => { state.food.someday = []; },
      (json, state) => { state.checkins[1].result.areas[0].note = {}; },
      (json, state) => { state.checkins[0].poses = ["front", "top"]; }
    ];
    for (const change of changes) expect(broken(change).ok, String(change)).toBe(false);
  });

  it("refuses absurd sizes", () => {
    expect(broken((json, state) => { state.weights = Array(20_000).fill({date: TODAY, kg: 80}); }).ok).toBe(false);
    expect(broken((json, state) => { state.plan.days = Array(50).fill(state.plan.days[0]); }).ok).toBe(false);
    expect(broken((json, state) => { state.food["2026-12-24"] = Array(5000).fill(state.food["2026-12-24"][0]); }).ok).toBe(false);
    expect(broken(json => { json.photos[0].dataUrl = JPEG + "A".repeat(4_000_000); }).ok).toBe(false);
  });

  it("refuses photos that are not JPEG or belong to no check-in", () => {
    for (const change of [{dataUrl: "data:image/png;base64,iVBO"}, {dataUrl: "https://example.com/a.jpg"}, {dataUrl: "data:image/jpeg;base64,"}, {dataUrl: "data:image/jpeg;base64,<b>x"}, {checkinId: "c9"}, {pose: "back"}, {pose: "side"}]) {
      expect(broken(json => { Object.assign(json.photos[0], change); }).ok, JSON.stringify(change)).toBe(false);
    }
  });
});

it("knows when the weight is for each hand and when a set has two sides", () => {
  const each = EXERCISES.filter(inEachHand).map(({id}) => id);
  expect(each).toContain("dumbbell-curl");
  for (const id of ["dumbbell-row", "goblet-squat", "bench-press", "push-up"]) expect(each).not.toContain(id);
  expect(EXERCISES.filter(hasSides).map(({id}) => id)).toEqual(expect.arrayContaining(["dumbbell-row", "reverse-lunge", "side-plank"]));
  expect(hasSides(exercise("barbell-squat"))).toBe(false);
});

describe("foods", () => {
  it("has sound numbers and unique entries", () => {
    expect(FOODS.length).toBeGreaterThanOrEqual(45);
    expect(new Set(FOODS.map(({id}) => id)).size).toBe(FOODS.length);
    expect(new Set(FOODS.map(({name}) => name)).size).toBe(FOODS.length);
    for (const {name, portion, kcal, protein, veg} of FOODS) {
      // The screens are in English. Indian names stand beside the food, not in its size.
      expect(portion).toMatch(/^\d+ (medium|large|small|idli|eggs|almonds|slices|g( dry| cooked)?|(bowl|plate|glass|handful|scoop|tablespoon|piece|cup|teaspoon), \d+ (g|ml))$/);
      expect(kcal > 0 && kcal < 600 && protein * 4 <= kcal * 1.05, name).toBe(true);
      expect(portion.length > 0 && typeof veg === "boolean", name).toBe(true);
    }
    expect(FOODS.filter(({veg}) => !veg).map(({id}) => id).every(id => /egg|omelette|chicken|fish|mutton/.test(id))).toBe(true);
  });

  it("finds food in Hindi and English, best match first", () => {
    const find = text => searchFoods(text).map(({id}) => id);
    expect(find("dahi")).toEqual(["dahi"]);
    expect(find("curd")).toEqual(["dahi"]);
    expect(find("  RICE ")).toEqual(["chawal", "jeera-rice"]);
    expect(find("egg")).toEqual(["egg", "egg-white"]);
    expect(find("dal")[0]).toBe("dal");
    expect(find("aloo par")).toEqual(["aloo-paratha"]);
    expect(find("pizza")).toEqual([]);
    expect(find("!!")).toEqual([]);
    expect(searchFoods("  ")).toEqual(FOODS);
  });
});
