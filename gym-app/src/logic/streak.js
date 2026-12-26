import {addDays, weekStart} from "./dates.js";

export function streak(sessions, daysPerWeek, today) {
  const weeks = new Map();
  for (const {date} of sessions) {
    const week = weekStart(date);
    weeks.set(week, (weeks.get(week) ?? new Set()).add(date));
  }
  const trained = week => weeks.get(week)?.size ?? 0;
  const now = weekStart(today);
  const thisWeek = trained(now);
  let count = thisWeek >= daysPerWeek ? 1 : 0;
  for (let week = addDays(now, -7); trained(week) >= daysPerWeek; week = addDays(week, -7)) count += 1;
  return {weeks: count, thisWeek};
}
