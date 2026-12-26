const grouped = new Intl.NumberFormat("en-IN", {maximumFractionDigits: 0});

/** 120000 -> "₹1,20,000" */
export function rupees(n) {
  const amount = Math.round(Number(n) || 0);
  return `${amount < 0 ? "-" : ""}₹${grouped.format(Math.abs(amount))}`;
}
