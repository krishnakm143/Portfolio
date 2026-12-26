import {daysBetween, showDate} from "../../shared/dates.js";
import {rupees} from "../../shared/money.js";

export const METHODS = [["cash", "Cash"], ["upi", "UPI"], ["card", "Card"], ["bank", "Bank"]];
export const METHOD_NAMES = Object.fromEntries(METHODS);

export const OUTCOMES = [
  ["talked", "Baat hui"],
  ["no_answer", "Phone nahi uthaya"],
  ["call_later", "Baad mein call karein"],
  ["will_pay", "Paise denge"],
  ["will_join", "Join karenge"],
  ["not_interested", "Nahi chahiye"],
  ["messaged", "Message bheja"]
];
export const OUTCOME_NAMES = Object.fromEntries(OUTCOMES);
export const KINDS = [["call", "Call"], ["whatsapp", "WhatsApp"], ["visit", "Gym mein mile"]];
export const KIND_NAMES = Object.fromEntries(KINDS);

export const STATUS_NAMES = {active: "Active", ending: "Jald khatam", ended: "Khatam", none: "Membership nahi", archived: "Archive mein"};
export const LEAD_STATUS_NAMES = {open: "Baat chal rahi hai", joined: "Member ban gaye", lost: "Nahi aayenge"};
export const GENDERS = [["", "Nahi bataya"], ["male", "Purush"], ["female", "Mahila"], ["other", "Anya"]];

export const days = n => `${n} din`;
export const planLength = ({unit, count}) => `${count} ${unit === "day" ? "din" : count === 1 ? "mahina" : "mahine"}`;
export const shortDate = day => showDate(day).replace(/ \d{4}$/, "");

export function lastDay(row, today) {
  if (!row.endsOn) return "Membership nahi";
  const left = row.daysLeft ?? daysBetween(today, row.endsOn);
  if (left < 0) return `${days(-left)} pehle khatam`;
  if (left === 0) return "Aaj aakhri din";
  return `${days(left)} bache, ${shortDate(row.endsOn)} tak`;
}

export function callDay(day, today) {
  if (!day) return "Agla call tay nahi";
  const gap = daysBetween(today, day);
  if (gap === 0) return "Aaj call karna hai";
  if (gap === 1) return "Kal call karna hai";
  if (gap < 0) return `Call ${days(-gap)} se baaki`;
  return `Agla call ${shortDate(day)}`;
}

export function reasonWords(section, row, today) {
  switch (section) {
    case "followUps": return row.type === "lead" ? `Enquiry${row.interest ? `: ${row.interest}` : ""}` : callDay(row.nextFollowUpOn, today);
    case "due": return `${rupees(row.due)} baaki`;
    case "ended":
    case "ending": return lastDay(row, today);
    case "missing": return row.lastVisit ? `${days(daysBetween(row.lastVisit, today))} se nahi aaye` : "Kai din se nahi aaye";
    default: return "Aaj birthday hai";
  }
}

// The heavy figure at the left of a row: a number and, when needed, its unit.
export function figureOf(section, row, today) {
  switch (section) {
    case "due": return {big: rupees(row.due), small: "baaki"};
    case "ended": return {big: String(-row.daysLeft), small: "din ho gaye"};
    case "ending": return row.daysLeft === 0 ? {big: "Aaj", small: "aakhri din"} : {big: String(row.daysLeft), small: "din bache"};
    case "missing": return {big: String(daysBetween(row.lastVisit, today)), small: "din se nahi aaye"};
    case "birthdays": return {big: "Aaj", small: "birthday"};
    default: {
      const late = daysBetween(row.nextFollowUpOn, today);
      return late > 0 ? {big: String(late), small: "din se baaki"} : {big: "Aaj", small: "call"};
    }
  }
}

export function nextAction(row, reasons, lead) {
  if (lead) return "note";
  if (row.due > 0) return "payment";
  if (["ended", "ending"].includes(row.status) || reasons.includes("ended") || reasons.includes("ending")) return "renew";
  return "note";
}
