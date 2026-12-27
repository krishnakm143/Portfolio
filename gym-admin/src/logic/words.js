import {daysBetween, showDate} from "../../shared/dates.js";
import {rupees} from "../../shared/money.js";

export const METHODS = [["cash", "Cash"], ["upi", "UPI"], ["card", "Card"], ["bank", "Bank"]];
export const METHOD_NAMES = Object.fromEntries(METHODS);

export const OUTCOMES = [
  ["talked", "Spoke to them"],
  ["no_answer", "No answer"],
  ["call_later", "Call back later"],
  ["will_pay", "Will pay"],
  ["will_join", "Will join"],
  ["not_interested", "Not interested"],
  ["messaged", "Message sent"]
];
export const OUTCOME_NAMES = Object.fromEntries(OUTCOMES);
export const KINDS = [["call", "Call"], ["whatsapp", "WhatsApp"], ["visit", "Met at the gym"]];
export const KIND_NAMES = Object.fromEntries(KINDS);

export const STATUS_NAMES = {active: "Active", ending: "Ending soon", ended: "Ended", none: "No membership", archived: "Archived"};
export const LEAD_STATUS_NAMES = {open: "In progress", joined: "Joined as member", lost: "Not joining"};
export const GENDERS = [["", "Not given"], ["male", "Male"], ["female", "Female"], ["other", "Other"]];

export const days = n => `${n} ${n === 1 ? "day" : "days"}`;
export const planLength = ({unit, count}) => `${count} ${unit === "day" ? (count === 1 ? "day" : "days") : count === 1 ? "month" : "months"}`;
export const shortDate = day => showDate(day).replace(/ \d{4}$/, "");

export function lastDay(row, today) {
  if (!row.endsOn) return "No membership";
  const left = row.daysLeft ?? daysBetween(today, row.endsOn);
  if (left < 0) return `Ended ${days(-left)} ago`;
  if (left === 0) return "Last day is today";
  return `${days(left)} left, until ${shortDate(row.endsOn)}`;
}

export function callDay(day, today) {
  if (!day) return "No call planned";
  const gap = daysBetween(today, day);
  if (gap === 0) return "Call today";
  if (gap === 1) return "Call tomorrow";
  if (gap < 0) return `Call is ${days(-gap)} late`;
  return `Next call ${shortDate(day)}`;
}

export function reasonWords(section, row, today) {
  switch (section) {
    case "followUps": return row.type === "lead" ? `Enquiry${row.interest ? `: ${row.interest}` : ""}` : callDay(row.nextFollowUpOn, today);
    case "due": return `${rupees(row.due)} due`;
    case "ended":
    case "ending": return lastDay(row, today);
    case "missing": return row.lastVisit ? `Not seen for ${days(daysBetween(row.lastVisit, today))}` : "Not seen for days";
    default: return "Birthday today";
  }
}

// The heavy figure at the left of a row: a number and, when needed, its unit.
export function figureOf(section, row, today) {
  switch (section) {
    case "due": return {big: rupees(row.due), small: "due"};
    case "ended": return {big: String(-row.daysLeft), small: "days ago"};
    case "ending": return row.daysLeft === 0 ? {big: "Today", small: "last day"} : {big: String(row.daysLeft), small: "days left"};
    case "missing": return {big: String(daysBetween(row.lastVisit, today)), small: "days away"};
    case "birthdays": return {big: "Today", small: "birthday"};
    default: {
      const late = daysBetween(row.nextFollowUpOn, today);
      return late > 0 ? {big: String(late), small: "days late"} : {big: "Today", small: "call"};
    }
  }
}

export function nextAction(row, reasons, lead) {
  if (lead) return "note";
  if (row.due > 0) return "payment";
  if (["ended", "ending"].includes(row.status) || reasons.includes("ended") || reasons.includes("ending")) return "renew";
  return "note";
}
