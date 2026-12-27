import {addDays, daysBetween} from "./dates.js";
import {liftedIn} from "./muscles.js";
import {bests} from "./records.js";
import {round} from "./weights.js";

const SPAN = 28;
// Before this there is not enough to compare.
export const TREND_DAYS = 35;

const average = list => list.length ? list.reduce((sum, value) => sum + value, 0) / list.length : null;

// The last four weeks beside the four before them. `good` is null when up or down is neither.
export function trends({sessions, food, weights, profile}, today) {
  const first = sessions[0]?.date;
  const age = first ? daysBetween(first, today) : 0;
  if (age < TREND_DAYS) return {wait: TREND_DAYS - age, list: []};
  const [middle, start] = [addDays(today, -SPAN), addDays(today, -2 * SPAN)];
  const isNow = date => date > middle && date <= today;
  const isBefore = date => date > start && date <= middle;
  const list = [];
  // `least` is a change too small to talk about.
  const add = (id, now, before, least, wish = 1) => {
    if (now === null || before === null) return;
    const change = now - before;
    const way = Math.abs(change) < least ? 0 : Math.sign(change);
    list.push({id, now, before, way, good: way === 0 || wish === 0 ? null : way === wish});
  };

  const [recent, older] = [isNow, isBefore].map(inside => sessions.filter(({date}) => inside(date)));
  const days = group => new Set(group.map(({date}) => date)).size;
  const olderWeeks = Math.min(SPAN, daysBetween(first, middle) + 1) / 7;
  add("workouts", round(days(recent) / 4, 1), round(days(older) / olderWeeks, 1), 0.25);

  const [strongNow, strongBefore] = [recent, older].map(bests);
  const both = Object.keys(strongNow).filter(id => strongBefore[id]);
  if (both.length) add("strength", round(average(both.map(id => (strongNow[id].value / strongBefore[id].value - 1) * 100)), 1), 0, 0.5);

  const lifted = group => average(group.map(liftedIn).filter(kg => kg > 0));
  const [liftedNow, liftedBefore] = [lifted(recent), lifted(older)];
  add("lifted", liftedNow, liftedBefore, (liftedBefore ?? 0) * 0.02);

  const protein = inside => {
    const logged = Object.entries(food).filter(([date, items]) => inside(date) && items.length).map(([, items]) => items.reduce((sum, item) => sum + item.protein, 0));
    return logged.length >= 3 ? average(logged) : null;
  };
  add("protein", protein(isNow), protein(isBefore), 4);

  const weight = inside => {
    const logged = weights.filter(({date}) => inside(date)).map(({kg}) => kg);
    return logged.length >= 2 ? average(logged) : null;
  };
  add("weight", weight(isNow), weight(isBefore), 0.2, {fat_loss: -1, muscle: 1}[profile.goal] ?? 0);
  return {wait: 0, list};
}
