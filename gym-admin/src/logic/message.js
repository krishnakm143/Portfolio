import {daysBetween, showDate} from "../../shared/dates.js";
import {rupees} from "../../shared/money.js";
import {DEFAULT_TEMPLATES, fillTemplate} from "../../shared/messages.js";

export const MESSAGE_NAMES = {
  due: "Fees baaki",
  ending: "Membership jald khatam",
  ended: "Membership khatam",
  welcome: "Welcome",
  receipt: "Receipt",
  birthday: "Birthday",
  missing: "Kai din se nahi aaye",
  lead: "Enquiry"
};

const PLACE_NAMES = {
  name: "naam", gym: "gym ka naam", due: "baaki rakam", end_date: "aakhri tareekh", plan: "plan",
  amount: "payment", receipt: "receipt number", days: "din", upi: "UPI ID"
};
export const PLACES = Object.entries(PLACE_NAMES);

export function messageKind(row, {section, lead} = {}) {
  if (lead) return "lead";
  if (section === "birthdays") return "birthday";
  if (section === "missing") return "missing";
  if (row.due > 0) return "due";
  if (row.status === "ended" || row.status === "ending") return row.status;
  return section ? "missing" : "welcome";
}

export function messageValues({row, gym, today, kind, payment}) {
  const gap = kind === "missing" ? row.lastVisit && daysBetween(row.lastVisit, today) : row.daysLeft && Math.abs(row.daysLeft);
  return {
    name: row.name,
    gym: gym?.name ?? "",
    due: row.due > 0 ? rupees(row.due) : "",
    end_date: row.endsOn ? showDate(row.endsOn) : "",
    plan: row.planName ?? "",
    amount: payment ? rupees(payment.amount) : "",
    receipt: payment ? String(payment.receiptNo) : "",
    days: gap ? String(gap) : "",
    upi: gym?.upiId ?? ""
  };
}

export function messageText(options) {
  const text = options.gym?.templates?.[options.kind] || DEFAULT_TEMPLATES[options.kind];
  return fillTemplate(text, messageValues(options));
}
