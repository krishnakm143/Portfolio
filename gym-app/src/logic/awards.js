import {addDays, weekStart} from "./dates.js";
import {liftedIn} from "./muscles.js";
import {bests} from "./records.js";

// Every award is a weight plate with a number on it. The colour says what it is for.
const KINDS = {
  workouts: {tone: "yellow", steps: [1, 10, 25, 50, 100, 200], name: n => n === 1 ? "First workout" : `${n} workouts`, how: n => n === 1 ? "Finish your first workout." : `Finish ${n} workouts.`},
  weeks: {tone: "green", steps: [1, 4, 12, 26], name: n => n === 1 ? "Full week" : `${n} full weeks`, how: n => n === 1 ? "Do every planned workout of a week." : `Do every planned workout for ${n} weeks in a row.`},
  records: {tone: "blue", steps: [1, 10, 25], name: n => n === 1 ? "First record" : `${n} records`, how: n => n === 1 ? "Beat your best in one exercise." : `Beat your own best ${n} times.`},
  tons: {tone: "red", steps: [1, 10, 50, 100, 500], name: n => `${n} ${n === 1 ? "ton" : "tons"} lifted`, how: n => `Lift ${n === 1 ? "1,000 kg" : `${n} tons`} in all your workouts together.`}
};

// Goes through the workouts in order, so each award knows the day it was earned.
export function awards({sessions, profile}) {
  const now = {workouts: 0, weeks: 0, records: 0, tons: 0};
  const list = Object.entries(KINDS).flatMap(([kind, {tone, steps, name, how}]) => steps.map(need => ({id: `${kind}-${need}`, kind, tone, need, name: name(need), how: how(need), earnedOn: null, by: null})));
  const best = {};
  const days = new Map();
  let row = 0;
  let last = null;
  for (const session of [...sessions].sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0)) {
    now.workouts += 1;
    now.tons += liftedIn(session) / 1000;
    for (const [id, {value}] of Object.entries(bests([session]))) {
      if (best[id] && value > best[id]) now.records += 1;
      best[id] = Math.max(best[id] ?? 0, value);
    }
    const week = weekStart(session.date);
    const dates = days.get(week) ?? new Set();
    const before = dates.size;
    days.set(week, dates.add(session.date));
    if (before < profile.daysPerWeek && dates.size >= profile.daysPerWeek) {
      row = last === addDays(week, -7) ? row + 1 : 1;
      last = week;
      now.weeks = Math.max(now.weeks, row);
    }
    for (const award of list) if (!award.earnedOn && now[award.kind] >= award.need) Object.assign(award, {earnedOn: session.date, by: session.id});
  }
  return list.map(award => ({...award, now: Math.min(award.need, now[award.kind])}));
}

// What to show first: the newest ones, then the next one of each kind, the closest first.
export function sortAwards(list) {
  const earned = list.filter(({earnedOn}) => earnedOn).sort((a, b) => a.earnedOn < b.earnedOn ? 1 : a.earnedOn > b.earnedOn ? -1 : b.need - a.need);
  const open = list.filter(({earnedOn}) => !earnedOn).sort((a, b) => b.now / b.need - a.now / a.need || a.need - b.need);
  return {earned, open};
}
