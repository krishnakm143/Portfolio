import {cleanPhone, plainDigits} from "../../shared/phone.js";

// "2,700" and "₹ 2700" are read as 2700; anything unclear is null, never a guess.
export function readRupees(text) {
  const plain = plainDigits(text).replace(/[₹,\s]/g, "").replace(/^rs\.?/i, "");
  return /^\d{1,7}$/.test(plain) ? Number(plain) : null;
}

export const nameError = text => (text.trim() ? "" : "Naam likhein.");

export function phoneError(text) {
  if (!text.trim()) return "Phone number likhein.";
  return cleanPhone(text) ? "" : "Mobile number 10 ank ka hota hai, 6 se 9 ke beech se shuru.";
}

export function amountError(text, {zero = false} = {}) {
  const amount = readRupees(text);
  if (amount === null) return "Poore rupaye mein likhein, jaise 1500.";
  return amount || zero ? "" : "Rakam 0 se zyada honi chahiye.";
}

export function changedOnly(values, start) {
  return Object.fromEntries(Object.entries(values).filter(([key, value]) => value !== start[key]));
}
