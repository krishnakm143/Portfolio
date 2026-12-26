// Every date is a "YYYY-MM-DD" string. The maths runs in UTC so no clock change can move a day.

const DAY_MS = 86_400_000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const pad = (n, width = 2) => String(n).padStart(width, "0");
const toDay = date => `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
const toDate = day => new Date(`${day}T00:00:00Z`);

export function isDay(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = toDate(value);
  return !Number.isNaN(date.getTime()) && toDay(date) === value;
}

export function todayIn(tz = "Asia/Kolkata", now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit"})
    .formatToParts(new Date(now));
  const part = type => parts.find(p => p.type === type).value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function addDays(day, n) {
  return toDay(new Date(toDate(day).getTime() + n * DAY_MS));
}

/** Days from a to b: positive when b is later. */
export function daysBetween(a, b) {
  return Math.round((toDate(b) - toDate(a)) / DAY_MS);
}

/** Last day of a membership, that day included. 5 Jan + 1 month = 4 Feb; 31 Jan + 1 month = 28 Feb. */
export function membershipEnd(startsOn, unit, count) {
  if (unit === "day") return addDays(startsOn, count - 1);
  const [year, month, date] = startsOn.split("-").map(Number);
  const lastOfTarget = new Date(Date.UTC(year, month - 1 + count + 1, 0));
  // The start date does not exist in the target month (31 Jan, one month): the month's last day is the end.
  if (date > lastOfTarget.getUTCDate()) return toDay(lastOfTarget);
  return toDay(new Date(Date.UTC(year, month - 1 + count, date - 1)));
}

/** The day after the current end when that is today or later, otherwise today. */
export function renewalStart(currentEnd, today) {
  if (!currentEnd) return today;
  const next = addDays(currentEnd, 1);
  return next >= today ? next : today;
}

/** "2026-12-26" -> "26 Dec 2026" */
export function showDate(day) {
  if (!isDay(day)) return "";
  const [year, month, date] = day.split("-").map(Number);
  return `${date} ${MONTHS[month - 1]} ${year}`;
}
