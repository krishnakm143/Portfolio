import {amountError, readRupees} from "./input.js";

export const PAY_CHOICES = [["full", "Poore diye"], ["part", "Thode diye"], ["none", "Abhi nahi"]];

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
  if (!plan) errors.planId = "Plan chunein.";
  if (!values.startsOn) errors.startsOn = "Shuru hone ki tareekh chunein.";
  if (values.discount.trim()) {
    errors.discount = amountError(values.discount, {zero: true});
    if (!errors.discount && plan && sums.discount > plan.price) errors.discount = "Discount plan ki fees se zyada hai.";
  }
  if (sums.total > 0 && !values.pay) errors.pay = "Paise mile ya nahi, ek chunein.";
  if (values.pay === "part") errors.amount = amountError(values.amount);
  if (sums.paid > 0) errors.paidOn = paidOnError(values.paidOn, today);
  return errors;
}

export const paidOnError = (day, today) => (!day ? "Payment ki tareekh chunein." : day > today ? "Aage ki tareekh nahi chalegi." : "");

export function membershipBody(values, plan, sums, requestId) {
  const body = {planId: plan.id, startsOn: values.startsOn, price: plan.price, discount: sums.discount, requestId};
  if (sums.paid > 0) {
    body.payment = {amount: sums.paid, method: values.method, paidOn: values.paidOn, note: values.note.trim() || undefined};
  }
  return body;
}
