import {amountError, readRupees} from "./input.js";

export const PAY_CHOICES = [["full", "Paid in full"], ["part", "Paid a part"], ["none", "Not yet"]];

export const startValues = (today, startsOn = today) => (
  {planId: "", startsOn, discount: "", pay: "", amount: "", method: "cash", paidOn: today, note: ""}
);

export function bill(values, plan, {due = 0, advance = 0} = {}) {
  const price = plan?.price ?? 0;
  const discount = values.discount.trim() ? readRupees(values.discount) ?? 0 : 0;
  const total = price - discount + due - advance;
  const paid = {full: Math.max(total, 0), part: readRupees(values.amount) ?? 0}[values.pay] ?? 0;
  return {price, discount, before: due - advance, total, paid, left: total - paid};
}

export function checkMembership(values, plan, sums, today) {
  const errors = {};
  if (!plan) errors.planId = "Pick a plan.";
  if (!values.startsOn) errors.startsOn = "Pick a start date.";
  if (values.discount.trim()) {
    errors.discount = amountError(values.discount, {zero: true});
    if (!errors.discount && plan && sums.discount > plan.price) errors.discount = "The discount is more than the plan's fee.";
  }
  if (sums.total > 0 && !values.pay) errors.pay = "Pick whether they paid.";
  if (values.pay === "part") errors.amount = amountError(values.amount);
  if (sums.paid > 0) errors.paidOn = paidOnError(values.paidOn, today);
  return errors;
}

export const paidOnError = (day, today) => (!day ? "Pick the payment date." : day > today ? "The date cannot be in the future." : "");

export function membershipBody(values, plan, sums, requestId) {
  const body = {planId: plan.id, startsOn: values.startsOn, price: plan.price, discount: sums.discount, requestId};
  if (sums.paid > 0) {
    body.payment = {amount: sums.paid, method: values.method, paidOn: values.paidOn, note: values.note.trim() || undefined};
  }
  return body;
}
