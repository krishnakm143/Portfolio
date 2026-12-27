import {cleanPhone, plainDigits} from "../../shared/phone.js";

// "2,700" and "₹ 2700" are read as 2700; anything unclear is null, never a guess.
export function readRupees(text) {
  const plain = plainDigits(text).replace(/[₹,\s]/g, "").replace(/^rs\.?/i, "");
  return /^\d{1,7}$/.test(plain) ? Number(plain) : null;
}

export const nameError = text => (text.trim() ? "" : "Enter a name.");

export function phoneError(text) {
  if (!text.trim()) return "Enter a phone number.";
  return cleanPhone(text) ? "" : "A mobile number has 10 digits and starts with 6, 7, 8 or 9.";
}

export function amountError(text, {zero = false} = {}) {
  const amount = readRupees(text);
  if (amount === null) return "Enter whole rupees, for example 1500.";
  return amount || zero ? "" : "The amount must be more than 0.";
}

export function changedOnly(values, start) {
  return Object.fromEntries(Object.entries(values).filter(([key, value]) => value !== start[key]));
}
