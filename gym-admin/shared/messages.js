import {isDay, showDate} from "./dates.js";
import {rupees} from "./money.js";

export const TEMPLATE_KINDS = ["due", "ending", "ended", "welcome", "receipt", "birthday", "missing", "lead"];

export const PLACEHOLDERS = ["name", "gym", "due", "end_date", "plan", "amount", "receipt", "days", "upi"];

export const DEFAULT_TEMPLATES = {
  due: `Namaste {name} ji,
{gym} ki {due} fees baaki hai.
UPI se bhej sakte ho: {upi}
Payment ke baad screenshot yahin bhej dena. Dhanyavaad!`,
  ending: `Namaste {name} ji,
Aapki {gym} membership {end_date} ko khatam ho rahi hai.
Plan: {plan}
Aage bhi continue karna hai to bata dena, hum renew kar denge.`,
  ended: `Namaste {name} ji,
Aapki {gym} membership {end_date} ko khatam ho gayi thi.
Wapas shuru karne ka mann ho to bata dena. Aapka intezaar hai!`,
  welcome: `Namaste {name} ji, {gym} mein aapka swagat hai!
Plan: {plan}
Aakhri din: {end_date}
Koi bhi sawaal ho to isi number par message kar dena.`,
  receipt: `Namaste {name} ji,
{amount} mil gaye. Dhanyavaad!
Receipt no: {receipt}
Plan: {plan}
Aakhri din: {end_date}
Baaki: {due}
{gym}`,
  birthday: `Janamdin mubarak ho {name} ji!
{gym} ki poori team ki taraf se dher saari shubhkaamnayein.`,
  missing: `Namaste {name} ji,
Aap {days} din se gym nahi aaye. Sab theek hai na?
Kal milte hain, thoda thoda karke phir se shuru karte hain.
{gym}`,
  lead: `Namaste {name} ji,
{gym} mein interest dikhane ke liye dhanyavaad!
Ek baar aakar gym dekh lo, trial ke liye kab aana chahoge?`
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
