import {addDays, daysBetween} from "./dates.js";

export const round = (value, digits = 1) => Number(value.toFixed(digits));

// Slope of the best-fit line through [{date, value}], per week.
export function slopePerWeek(points) {
  const days = points.map(({date}) => daysBetween(points[0].date, date));
  const meanDay = days.reduce((sum, day) => sum + day, 0) / days.length;
  const meanValue = points.reduce((sum, {value}) => sum + value, 0) / points.length;
  const spread = days.reduce((sum, day) => sum + (day - meanDay) ** 2, 0);
  if (!spread) return 0;
  return points.reduce((sum, {value}, i) => sum + (days[i] - meanDay) * (value - meanValue), 0) / spread * 7;
}

// Each point is the average of the week up to it, so one salty dinner does not look like fat.
export function smooth(weights) {
  return weights.map(({date}) => {
    const from = addDays(date, -6);
    const week = weights.filter(item => item.date >= from && item.date <= date);
    return {date, kg: round(week.reduce((sum, {kg}) => sum + kg, 0) / week.length, 2)};
  });
}

// Real change per week, or null while the last 21 days do not say enough.
export function weightRate(weights, today) {
  const recent = weights.filter(({date}) => date > addDays(today, -21) && date <= today);
  if (recent.length < 4 || daysBetween(recent[0].date, recent.at(-1).date) < 10) return null;
  return slopePerWeek(recent.map(({date, kg}) => ({date, value: kg})));
}

export function currentKg({weights, profile}) {
  return weights.length ? smooth(weights).at(-1).kg : profile.startKg;
}

export function bmi(kg, heightCm) {
  return kg / (heightCm / 100) ** 2;
}

// Above BMI 30, protein and lifting capacity follow the weight at BMI 25, not the total.
export function leanerKg(kg, heightCm) {
  return bmi(kg, heightCm) > 30 ? 25 * (heightCm / 100) ** 2 : kg;
}
