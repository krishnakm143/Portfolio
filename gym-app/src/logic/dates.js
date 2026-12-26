const DAY = 86_400_000;

// Day keys are plain calendar days, so the maths runs in UTC where no day is 23 or 25 hours long.
const toUtc = key => {
  const [year, month, day] = key.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
};

export function dayKey(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function addDays(key, n) {
  return new Date(toUtc(key) + n * DAY).toISOString().slice(0, 10);
}

export function daysBetween(a, b) {
  return Math.round((toUtc(b) - toUtc(a)) / DAY);
}

export function weekStart(key) {
  const sinceMonday = (new Date(toUtc(key)).getUTCDay() + 6) % 7;
  return addDays(key, -sinceMonday);
}

export function isDayKey(value) {
  return typeof value === "string" && /^[12]\d{3}-\d{2}-\d{2}$/.test(value)
    && !Number.isNaN(toUtc(value)) && addDays(value, 0) === value;
}
