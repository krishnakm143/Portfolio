// Port of promptshield/pii.py: every numeric identifier must pass its checksum.
function luhn(s) {
  const d = s.replace(/\D/g, "");
  if (d.length < 13 || d.length > 19) return false;
  let total = 0;
  [...d].reverse().forEach((c, i) => {
    const n = i % 2 ? c * 2 : +c;
    total += n > 9 ? n - 9 : n;
  });
  return total % 10 === 0;
}

function iban(s) {
  const t = s.replace(/\s/g, "").toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(t)) return false;
  let rem = 0;
  for (const c of t.slice(4) + t.slice(0, 4)) for (const d of String(parseInt(c, 36))) rem = (rem * 10 + +d) % 97;
  return rem === 1;
}

const D = ["0123456789", "1234067895", "2340178956", "3401289567", "4012395678", "5987604321", "6598710432", "7659821043", "8765932104", "9876543210"];
const P = ["0123456789", "1576283094", "5803796142", "8916043527", "9453126870", "4286573901", "2793806415", "7046913258"];
function verhoeff(s) {
  let c = 0;
  [...s.replace(/\D/g, "")].reverse().forEach((ch, i) => {
    c = +D[c][P[i % 8][ch]];
  });
  return c === 0;
}

const digitCount = s => s.replace(/\D/g, "").length;

// Order is priority: an earlier pattern wins an overlap.
const PATTERNS = [
  ["PRIVATE_KEY", /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g],
  ["API_KEY", /\b(?:sk-ant-[A-Za-z0-9_-]{20,}|sk-(?:proj-)?[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{36,}|xox[baprs]-[A-Za-z0-9-]{10,}|AIza[0-9A-Za-z_-]{35}|sk_live_[0-9A-Za-z]{20,}|eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})/g],
  ["API_KEY", /(?<=(?:^|[\s"'{,])(?:api[_-]?key|secret|token|password|passwd)["']?\s*[:=]\s*["']?)(?<![A-Za-z0-9_\-+/])[A-Za-z0-9_\-+/]{12,}/gi],
  ["IBAN", /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,4})?\b/g, iban],
  ["CREDIT_CARD", /(?<![\d-])(?:\d[ -]?){12,18}\d(?![\d-])/g, luhn],
  ["AADHAAR", /(?<!\d)[2-9]\d{3}[ -]?\d{4}[ -]?\d{4}(?!\d)/g, verhoeff],
  ["PAN", /\b[A-Z]{5}\d{4}[A-Z]\b/g, s => /^[A-Z]{3}[PCHFATBLJG]/.test(s)],
  ["EMAIL", /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g],
  ["PHONE", /(?<![\w+])(?<!\d[\s.-])(?:\+\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)[\s.-]?|\d{2,5}[\s.-])\d{3,4}[\s.-]?\d{3,4}(?![\w])(?![\s.-]\d)|(?<![\w+])(?:\+91[\s-]?)?[6-9]\d{9}(?!\d)/g, s => digitCount(s) >= 10 && digitCount(s) <= 15]
];

export const BLOCKED_TYPES = new Set(["API_KEY", "PRIVATE_KEY"]);

export function detectPII(text) {
  const found = [];
  PATTERNS.forEach(([type, re, valid], priority) => {
    for (const m of text.matchAll(re)) {
      if (valid && !valid(m[0])) continue;
      found.push({type, priority, start: m.index, end: m.index + m[0].length});
    }
  });
  found.sort((a, b) => a.priority - b.priority || b.end - b.start - (a.end - a.start));
  const kept = [];
  for (const c of found) if (kept.every(o => c.end <= o.start || c.start >= o.end)) kept.push(c);
  return kept.sort((a, b) => a.start - b.start);
}

export function redact(text, entities) {
  const counts = {};
  let out = "";
  let last = 0;
  for (const {type, start, end} of entities) {
    counts[type] = (counts[type] || 0) + 1;
    out += `${text.slice(last, start)}[[${type}_${counts[type]}]]`;
    last = end;
  }
  return out + text.slice(last);
}
