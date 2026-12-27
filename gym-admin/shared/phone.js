/** Hindi digits to 0-9, so "९८७६५" typed on a Hindi keyboard works too. */
export const plainDigits = text => String(text ?? "").replace(/[०-९]/g, d => String(d.charCodeAt(0) - 0x966));

/** Indian mobile number as 10 digits, or null. Takes +91, 0091, 91 and 0 in front, spaces, dashes, dots and brackets. */
export function cleanPhone(text) {
  const compact = plainDigits(text).replace(/[\s().\-\u2010-\u2015\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g, "");
  return /^(?:\+91|0091|91)?0?([6-9]\d{9})$/.exec(compact)?.[1] ?? null;
}

/** WhatsApp chat with the message ready, or null when the number is not usable. */
export function waLink(phone, text = "") {
  const clean = cleanPhone(phone);
  if (!clean) return null;
  return `https://wa.me/91${clean}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

export function telLink(phone) {
  const clean = cleanPhone(phone);
  return clean ? `tel:+91${clean}` : null;
}
