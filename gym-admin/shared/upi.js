// Some UPI apps show "+" as typed, so spaces must become %20. They also expect the "@" as it is.
const encode = text => encodeURIComponent(text).replaceAll("%40", "@");

/** Address behind the UPI QR code. Without an amount the payer types it. */
export function upiUri({id, name, amount, note}) {
  const params = [["pa", String(id ?? "").trim()], ["pn", String(name ?? "").trim()]];
  if (amount > 0) params.push(["am", Number(amount).toFixed(2)]);
  params.push(["cu", "INR"]);
  if (note) params.push(["tn", String(note).slice(0, 80)]);
  return `upi://pay?${params.filter(([, value]) => value).map(([key, value]) => `${key}=${encode(value)}`).join("&")}`;
}
