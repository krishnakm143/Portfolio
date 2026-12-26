const day = new Intl.DateTimeFormat("en-IN", {day: "numeric", month: "short"});
const longDay = new Intl.DateTimeFormat("en-IN", {day: "numeric", month: "long", year: "numeric"});
const fullDay = new Intl.DateTimeFormat("en-IN", {weekday: "long", day: "numeric", month: "long"});
const month = new Intl.DateTimeFormat("en-IN", {month: "long", year: "numeric"});
const number = new Intl.NumberFormat("en-IN", {maximumFractionDigits: 1});

const local = key => new Date(`${key}T12:00:00`);

export const showDay = key => day.format(local(key));
export const showLongDay = key => longDay.format(local(key));
export const showFullDay = key => fullDay.format(local(key));
export const showMonth = key => month.format(local(key));
export const showNumber = value => number.format(value);
export const signed = value => `${value > 0 ? "+" : value < 0 ? "−" : ""}${showNumber(Math.abs(value))}`;

export function clock(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

// How long something has been going on, from 0:00 to 1:05:09.
export function longClock(seconds) {
  const hours = Math.floor(seconds / 3600);
  return hours ? `${hours}:${clock(seconds % 3600).padStart(5, "0")}` : clock(seconds);
}

export const GOALS = {fat_loss: "Fat loss", muscle: "Muscle", strength: "Strength"};
export const MUSCLES = {chest: "Chest", back: "Back", shoulders: "Shoulders", arms: "Arms", legs: "Legs", glutes: "Glutes", core: "Core", waist: "Waist"};
// The muscles as the 3D figure shows them.
export const WORKING = {
  quads: "Front thighs", hams: "Back thighs", glutes: "Glutes", calves: "Calves", chest: "Chest", back: "Back",
  shoulders: "Shoulders", biceps: "Biceps", triceps: "Triceps", abs: "Stomach"
};
export const POSES = {front: "Front", side: "Side", back: "Back"};
export const UNITS = {kg: "kg", reps: "reps", sec: "sec"};

export function showTarget(kind, {weight, reps}) {
  if (kind === "timed") return `${reps} sec`;
  if (weight === null) return `${reps} reps`;
  return `${showNumber(weight)} kg × ${reps}`;
}
