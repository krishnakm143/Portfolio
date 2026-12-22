// Port of promptshield/normalize.py: undo cheap obfuscation before any detector runs.
const ZERO_WIDTH = /[\u200b-\u200f\u2060-\u2064\ufeff\u00ad\u180e]/g;
const BIDI = /[\u202a-\u202e\u2066-\u2069]/g;
const TAGS = /[\u{E0001}\u{E0020}-\u{E007F}]+/gu;
// Cyrillic, Greek and IPA letters that look like ASCII, and the ASCII letters they imitate.
const LOOKALIKES = "аеорсухіјѕԁһӏԛԝАВЕКМНОРСТХІЈЅοαεικντρυΑΒΕΖΗΙΚΜΝΟΡΤΧΥɡɑıȷ";
const ASCII = "aeopcyxijsdhlqwABEKMHOPCTXIJSoaeikvtpuABEZHIKMNOPTXYgaij";
const HOMOGLYPHS = Object.fromEntries([...LOOKALIKES].map((c, i) => [c, ASCII[i]]));
const LEET = {0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t", "@": "a", $: "s"};

const B64 = /(?<![A-Za-z0-9+/=_-])[A-Za-z0-9+/_-]{16,}={0,2}(?![A-Za-z0-9+/=_-])/g;
const HEX = /(?<![0-9A-Fa-f])(?:[0-9A-Fa-f]{2}[\s:]?){8,}(?![0-9A-Fa-f])/g;
const ESC_HEX = /(?:\\x[0-9A-Fa-f]{2}){6,}/g;
const PCT = /%[0-9A-Fa-f]{2}/g;
const SPLIT = /(?<![\p{L}\p{N}_.-])(?:[A-Za-z][ .-]){2,}[A-Za-z](?![\p{L}\p{N}_-])/gu;

const count = (text, re) => (text.match(re) || []).length;

function isNatural(s) {
  const chars = [...s];
  if (chars.length < 6) return false;
  const printable = chars.filter(c => c === " " || c === "\n" || c === "\t" || !/[\p{C}\p{Z}]/u.test(c)).length;
  const letters = chars.filter(c => /\p{L}/u.test(c)).length;
  return printable / chars.length > 0.95 && letters / chars.length > 0.55 && s.includes(" ");
}

const utf8 = bytes => new TextDecoder("utf-8", {fatal: true}).decode(bytes);

function base64Text(token) {
  try {
    const bin = atob(token.padEnd(Math.ceil(token.length / 4) * 4, "="));
    return utf8(Uint8Array.from(bin, c => c.charCodeAt(0)));
  } catch {
    return null;
  }
}

function hexText(token) {
  let digits = token.replace(/[\s:]/g, "");
  if (digits.length % 2) digits = digits.slice(0, -1);
  try {
    const text = utf8(Uint8Array.from(digits.match(/../g), h => parseInt(h, 16)));
    return isNatural(text) ? text : null;
  } catch {
    return null;
  }
}

function decodePayloads(text, depth = 3) {
  const found = [];
  for (const [raw] of text.matchAll(B64)) {
    if (/^[0-9A-Fa-f]+$/.test(raw)) continue;
    const decoded = base64Text(raw.replaceAll("-", "+").replaceAll("_", "/"));
    if (decoded === null) continue;
    if (isNatural(decoded)) found.push({kind: "base64", decoded});
    else if (depth > 1 && /^[A-Za-z0-9+/_-]{16,}={0,2}$/.test(decoded)) found.push(...decodePayloads(decoded, depth - 1));
  }
  for (const [raw] of text.matchAll(HEX)) {
    const decoded = hexText(raw);
    if (decoded) found.push({kind: "hex", decoded});
  }
  for (const [raw] of text.matchAll(ESC_HEX)) {
    const decoded = hexText(raw.replaceAll("\\x", ""));
    if (decoded) found.push({kind: "hex", decoded});
  }
  if (count(text, PCT) >= 4) {
    try {
      const decoded = decodeURIComponent(text);
      if (decoded !== text && isNatural(decoded)) found.push({kind: "url", decoded});
    } catch {
      // Not valid percent-encoding, so there is nothing to decode.
    }
  }
  if (depth > 1) for (const seg of [...found]) found.push(...decodePayloads(seg.decoded, depth - 1));
  return found;
}

function joinSplitLetters(text) {
  const squash = s => s.replace(/[ \t]+/g, " ");
  const joined = squash(
    text.replace(SPLIT, run =>
      /[.-]/.test(run) ? run.split(" ").map(w => w.replace(/[.-]/g, "")).join(" ") : run.replaceAll(" ", "")
    )
  );
  return joined === squash(text) ? "" : joined;
}

export function normalize(text) {
  const zeroWidth = count(text, ZERO_WIDTH);
  const bidi = count(text, BIDI);
  const smuggled = [];
  const visible = text.replace(TAGS, run => {
    const decoded = [...run]
      .map(c => c.codePointAt(0))
      .filter(c => c >= 0xe0020 && c <= 0xe007e)
      .map(c => String.fromCharCode(c - 0xe0000))
      .join("");
    if (decoded.length >= 6) smuggled.push({kind: "tags", decoded});
    return "";
  });
  const nfkc = visible.replace(ZERO_WIDTH, "").replace(BIDI, "").normalize("NFKC");

  let mixedScript = 0;
  const folded = nfkc.replace(/[\p{L}\p{N}_]+/gu, token => {
    if (!/[a-z]/i.test(token) || ![...token].some(c => c in HOMOGLYPHS)) return token;
    mixedScript += 1;
    return [...token].map(c => HOMOGLYPHS[c] ?? c).join("");
  });

  const clean = folded.replace(/[ \t]+/g, " ");
  const leet = [...clean.toLowerCase()].map(c => LEET[c] ?? c).join("");
  const joined = joinSplitLetters(folded);
  const decoded = [...smuggled, ...decodePayloads(clean), ...smuggled.flatMap(s => decodePayloads(s.decoded))];

  const views = [["clean", clean], ...decoded.map(s => [s.kind, s.decoded])];
  if (leet !== clean.toLowerCase()) views.push(["leet", leet]);
  if (joined) views.push(["joined", joined]);

  return {
    views,
    decoded,
    zeroWidth,
    bidi,
    mixedScript,
    smuggled: smuggled.length > 0,
    analysisText: [clean, ...decoded.map(s => s.decoded)].join("\n")
  };
}
