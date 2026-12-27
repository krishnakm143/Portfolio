import {daysBetween} from "./dates.js";
import {exercise, unitOf} from "./exercises.js";
import {liftSeries} from "./records.js";
import {round, smooth} from "./weights.js";

const byDate = (a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0;

export function nextCheckinIn(checkins, today) {
  if (!checkins.length) return 0;
  const last = [...checkins].sort(byDate).at(-1);
  return Math.min(7, Math.max(0, 7 - daysBetween(last.date, today)));
}

export function pickComparisons(checkins, current) {
  const earlier = checkins.filter(({id, date}) => id !== current.id && date < current.date).sort(byDate);
  const age = ({date}) => daysBetween(date, current.date);
  const last = earlier.at(-1);
  const month = earlier
    .filter(checkin => checkin !== last && age(checkin) >= 21 && age(checkin) <= 42)
    .sort((a, b) => Math.abs(age(a) - 28) - Math.abs(age(b) - 28))[0];
  const picked = [];
  for (const [when, checkin] of [["last", last], ["month", month], ["first", earlier[0]]]) {
    if (checkin && !picked.some(item => item.checkin === checkin)) picked.push({checkin, when});
  }
  return picked;
}

function weightNear(points, date) {
  const near = points
    .map(point => ({...point, gap: Math.abs(daysBetween(point.date, date))}))
    .filter(({gap}) => gap <= 10)
    .sort((a, b) => a.gap - b.gap)[0];
  return near ?? null;
}

function liftChanges(sessions) {
  const ids = [...new Set(sessions.flatMap(({items}) => items.map(({exerciseId}) => exerciseId)))].filter(exercise);
  return ids
    .map(id => ({move: exercise(id), series: liftSeries(sessions, id)}))
    .filter(({series}) => series.length > 1)
    .sort((a, b) => b.series.length - a.series.length)
    .slice(0, 8)
    .map(({move, series}) => {
      const change = round(series.at(-1).value - series[0].value);
      return {name: move.name, change: `${change > 0 ? "+" : ""}${change} ${unitOf(move)}`};
    });
}

// What happened between the first check-in and this one, to read next to the photos.
export function photoStats(state, current) {
  const from = [...state.checkins, current].sort(byDate)[0].date;
  const days = daysBetween(from, current.date);
  const sessions = state.sessions.filter(({date}) => date >= from && date <= current.date);
  const points = smooth(state.weights);
  const before = weightNear(points, from);
  const now = weightNear(points, current.date);
  // A short gap still counts as a week, or one workout would read as seven a week.
  const inWeek = Math.max(1, days / 7);
  return {
    weeks: round(days / 7),
    weightChange: before && now && before.date !== now.date ? round(now.kg - before.kg) : null,
    liftChanges: liftChanges(sessions),
    goal: state.profile.goal,
    workoutsPerWeek: round(sessions.length / inWeek)
  };
}
