import {describe, expect, it} from "vitest";
import {awards, sortAwards} from "../src/logic/awards.js";
import {addDays} from "../src/logic/dates.js";
import {liftedIn, sessionFacts} from "../src/logic/muscles.js";
import {TREND_DAYS, trends} from "../src/logic/trends.js";

const TODAY = "2026-12-26";
const ME = {goal: "muscle", daysPerWeek: 2};
const workout = (date, exerciseId, weight, ...reps) => ({
  id: `s-${date}`, date, dayName: "Upper A", startedAt: `${date}T06:00:00.000Z`, finishedAt: `${date}T06:42:00.000Z`,
  items: [{exerciseId, rest: 90, target: {weight, reps: 10, sets: reps.length}, sets: reps.map(count => ({weight, reps: count ?? 10, done: count !== null}))}]
});
const earned = (sessions, profile = ME) => awards({sessions, profile}).filter(({earnedOn}) => earnedOn).map(({id}) => id);

describe("what a workout came to", () => {
  it("counts only sets that were done", () => {
    expect(liftedIn(workout(TODAY, "bench-press", 60, 10, 8, null))).toBe(1080);
    expect(sessionFacts(workout(TODAY, "bench-press", 60, 10, 8, null))).toEqual({minutes: 42, sets: 2, reps: 18});
  });

  it("counts both dumbbells, and both sides where the sides take turns", () => {
    expect(liftedIn(workout(TODAY, "dumbbell-bench-press", 15, 10))).toBe(300);
    expect(liftedIn(workout(TODAY, "dumbbell-row", 20, 10))).toBe(400);
  });

  it("has no weight for a hold, and seconds are not reps", () => {
    const plank = workout(TODAY, "plank", null, 45, 40);
    expect(liftedIn(plank)).toBe(0);
    expect(sessionFacts(plank)).toMatchObject({sets: 2, reps: 0});
  });

  it("gives no length for a workout that was left open for hours", () => {
    expect(sessionFacts({...workout(TODAY, "plank", null, 45), finishedAt: `${TODAY}T20:00:00.000Z`}).minutes).toBeNull();
  });
});

describe("awards", () => {
  it("knows the day and the workout that earned each one", () => {
    const list = awards({sessions: [workout("2026-12-21", "bench-press", 60, 10), workout("2026-12-23", "bench-press", 62.5, 10)], profile: ME});
    const by = id => list.find(award => award.id === id);
    expect(by("workouts-1")).toMatchObject({earnedOn: "2026-12-21", by: "s-2026-12-21"});
    expect(by("records-1")).toMatchObject({earnedOn: "2026-12-23", now: 1});
    expect(by("weeks-1")).toMatchObject({earnedOn: "2026-12-23"});
    expect(by("tons-1")).toMatchObject({earnedOn: "2026-12-23", now: 1});
    expect(by("workouts-10")).toMatchObject({earnedOn: null, by: null, now: 2, need: 10});
  });

  it("needs full weeks in a row, and two workouts on one day are one day", () => {
    const week = monday => [workout(monday, "plank", null, 30), workout(addDays(monday, 2), "plank", null, 30)];
    const mondays = ["2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23"];
    expect(earned(mondays.flatMap(week))).toContain("weeks-4");
    expect(earned([...mondays.slice(0, 3), "2026-11-30"].flatMap(week))).not.toContain("weeks-4");
    expect(earned([workout("2026-11-02", "plank", null, 30), {...workout("2026-11-02", "plank", null, 30), id: "again"}])).not.toContain("weeks-1");
  });

  it("shows the newest first and then the closest", () => {
    const list = awards({sessions: Array.from({length: 11}, (_, i) => workout(addDays("2026-12-01", i), "bench-press", 60, 10)), profile: ME});
    const {earned: got, open} = sortAwards(list);
    expect(got[0].earnedOn >= got.at(-1).earnedOn).toBe(true);
    expect(got.map(({id}) => id)).toContain("workouts-10");
    expect(open.every(({earnedOn}) => !earnedOn)).toBe(true);
    expect(open[0].now / open[0].need).toBeGreaterThanOrEqual(open[1].now / open[1].need);
  });

  it("is empty but complete for a new member", () => {
    expect(earned([])).toEqual([]);
    expect(new Set(awards({sessions: [], profile: ME}).map(({id}) => id)).size).toBe(18);
  });
});

describe("trends", () => {
  const state = more => ({profile: ME, sessions: [], food: {}, weights: [], ...more});
  // Two workouts a week for eight weeks, 60 kg first and 66 kg in the last four.
  const eight = Array.from({length: 16}, (_, i) => 55 - Math.floor(i * 3.5)).map(ago => workout(addDays(TODAY, -ago), "bench-press", ago < 28 ? 66 : 60, 10, 10));
  const line = (answer, id) => answer.list.find(item => item.id === id);

  it("waits for five weeks", () => {
    expect(trends(state(), TODAY)).toEqual({wait: TREND_DAYS, list: []});
    expect(trends(state({sessions: [workout(addDays(TODAY, -34), "plank", null, 30)]}), TODAY).wait).toBe(1);
    expect(trends(state({sessions: [workout(addDays(TODAY, -35), "plank", null, 30)]}), TODAY).wait).toBe(0);
  });

  it("compares the last four weeks with the four before", () => {
    const answer = trends(state({sessions: eight}), TODAY);
    expect(line(answer, "workouts")).toMatchObject({now: 2, before: 2, way: 0, good: null});
    expect(line(answer, "strength")).toMatchObject({now: 10, way: 1, good: true});
    expect(line(answer, "lifted")).toMatchObject({now: 1320, before: 1200, good: true});
    expect(line(answer, "protein")).toBeUndefined();
  });

  it("calls the same weight change good or bad by the goal", () => {
    const weights = [[-50, 80], [-40, 80], [-12, 81], [-5, 81]].map(([ago, kg]) => ({date: addDays(TODAY, ago), kg}));
    const good = goal => line(trends(state({sessions: eight, weights, profile: {...ME, goal}}), TODAY), "weight").good;
    expect([good("muscle"), good("fat_loss"), good("strength")]).toEqual([true, false, null]);
  });

  it("leaves protein out until three days are logged on both sides", () => {
    const days = (from, count, protein) => Object.fromEntries(Array.from({length: count}, (_, i) => [addDays(TODAY, from - i), [{protein, kcal: 500}]]));
    expect(line(trends(state({sessions: eight, food: {...days(-1, 3, 120), ...days(-30, 2, 90)}}), TODAY), "protein")).toBeUndefined();
    expect(line(trends(state({sessions: eight, food: {...days(-1, 3, 120), ...days(-30, 3, 90)}}), TODAY), "protein")).toMatchObject({now: 120, before: 90, good: true});
  });
});
