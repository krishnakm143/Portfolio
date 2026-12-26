// Excel runs a cell that starts with one of these as a formula. An apostrophe makes it plain text.
const RISKY = /^[\s\u200b\ufeff]*[=+\-@\uff1d\uff0b\uff0d\uff20]|^[\t\r\n]/;

function cell(value) {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return String(value);
  const text = RISKY.test(value) ? `'${value}` : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** The mark in front makes Excel read Hindi names correctly. */
export const csv = rows => `\ufeff${rows.map(row => row.map(cell).join(",")).join("\r\n")}\r\n`;
