import {isDay, showDate} from "./dates.js";
import {rupees} from "./money.js";

export const TEMPLATE_KINDS = ["due", "ending", "ended", "welcome", "receipt", "birthday", "missing", "lead"];

export const PLACEHOLDERS = ["name", "gym", "due", "end_date", "plan", "amount", "receipt", "days", "upi"];

export const DEFAULT_TEMPLATES = {
  due: `Hello {name},
Your fee of {due} at {gym} is due.
You can pay by UPI: {upi}
Please send the payment screenshot here. Thank you!`,
  ending: `Hello {name},
Your {gym} membership ends on {end_date}.
Plan: {plan}
Would you like to continue? Reply here and we will renew it.`,
  ended: `Hello {name},
Your {gym} membership ended on {end_date}.
Reply here whenever you want to start again. We would love to have you back!`,
  welcome: `Hello {name}, welcome to {gym}!
Plan: {plan}
Last day: {end_date}
If you have any questions, message us on this number.`,
  receipt: `Hello {name},
We received {amount}. Thank you!
Receipt no: {receipt}
Plan: {plan}
Last day: {end_date}
Still due: {due}
{gym}`,
  birthday: `Happy birthday, {name}!
Best wishes from the whole team at {gym}.`,
  missing: `Hello {name},
We have not seen you at the gym for {days} days. Is everything okay?
Come in tomorrow and we will start again, one step at a time.
{gym}`,
  lead: `Hello {name},
Thank you for your interest in {gym}!
Come and see the gym. When would you like to come for a trial?`
};

function shown(key, value) {
  if (value === undefined || value === null) return "";
  if ((key === "due" || key === "amount") && typeof value === "number") return rupees(value);
  if (key === "end_date" && isDay(value)) return showDate(value);
  return String(value).trim();
}

/**
 * Fills {name}, {due} and the rest. A line whose placeholder has no value is left out; unknown ones stay as typed.
 * Give `due` and `amount` as numbers and `end_date` as YYYY-MM-DD, or anything already written out as text.
 */
export function fillTemplate(text, values = {}) {
  let dropped = false;
  const lines = String(text ?? "").split(/\r?\n/).flatMap(line => {
    let empty = false;
    const filled = line.replace(/\{([a-z_]+)\}/g, (whole, key) => {
      if (!PLACEHOLDERS.includes(key)) return whole;
      const value = shown(key, values[key]);
      if (!value) empty = true;
      return value;
    });
    if (!empty) return [filled];
    dropped = true;
    return [];
  });
  const result = lines.join("\n");
  return dropped ? result.replace(/\n{3,}/g, "\n\n").trim() : result;
}
