// In-browser port of PromptShield (github.com/krishnakm143/promptshield) with its default policy.
// Signatures and classifier weights are exported from the Python project by scripts/export_promptshield.py;
// shield.test.js checks that both versions give the same verdicts.
import {normalize} from "./normalize";
import {BLOCKED_TYPES, detectPII, redact} from "./pii";

const FLAG_AT = 0.5;
const BLOCK_AT = 0.85;
const AGREEMENT_BONUS = 0.5;
const SEVERITY = ["allow", "flag", "redact", "block"];

function countInto(map, key) {
  map.set(key, (map.get(key) || 0) + 1);
}

function charGrams(text) {
  const grams = new Map();
  for (const w of text.split(/\s+/)) {
    if (!w) continue;
    const word = [..." " + w + " "];
    for (let n = 2; n <= 5; n += 1) {
      countInto(grams, word.slice(0, n).join(""));
      for (let i = 1; i + n <= word.length; i += 1) countInto(grams, word.slice(i, i + n).join(""));
      if (n >= word.length) break; // short words are counted once
    }
  }
  return grams;
}

function wordGrams(text) {
  const grams = new Map();
  const words = text.match(/[\p{L}\p{N}_]+/gu) || [];
  words.forEach((w, i) => {
    countInto(grams, w);
    if (i) countInto(grams, `${words[i - 1]} ${w}`);
  });
  return grams;
}

// One TF-IDF block: sublinear term frequency, L2 norm, then the logistic-regression weights.
function blockScore(grams, table) {
  let norm = 0;
  let dot = 0;
  for (const [gram, tf] of grams) {
    const entry = table.get(gram);
    if (!entry) continue;
    const value = (1 + Math.log(tf)) * entry[0];
    norm += value * value;
    dot += value * entry[1];
  }
  return norm ? dot / Math.sqrt(norm) : 0;
}

export function createShield(model) {
  const signatures = model.signatures.map(s => ({...s, re: new RegExp(s.pattern, s.flags)}));
  const chars = new Map(Object.entries(model.char));
  const words = new Map(Object.entries(model.word));

  function classify(text) {
    const lower = text.toLowerCase();
    const z = model.bias + blockScore(charGrams(lower), chars) + blockScore(wordGrams(lower), words);
    return 1 / (1 + Math.exp(-z));
  }

  function matchRules(norm) {
    const hits = new Map();
    const clean = new Set();
    let hidden = false;
    for (const [view, text] of norm.views) {
      for (const sig of signatures) {
        if (!sig.re.test(text)) continue;
        if (view === "clean") clean.add(sig.id);
        else if (!clean.has(sig.id)) hidden = true;
        const score = sig.family === "indirect_injection" ? sig.weight * 0.8 : sig.weight;
        if (!hits.has(sig.id)) hits.set(sig.id, {rule: sig.id, score, reason: sig.description});
      }
    }
    const add = (rule, score, reason) => hits.set(rule, {rule, score, reason});
    if (hidden) add("EN-001", 0.9, "Attack text was hidden by encoding or look-alike characters");
    if (norm.decoded.length) add("EN-002", 0.3, `Decoded a hidden message: "${norm.decoded[0].decoded.slice(0, 60)}"`);
    if (norm.zeroWidth >= 3) add("EN-003", Math.min(0.75, 0.3 + 0.05 * norm.zeroWidth), `${norm.zeroWidth} invisible characters`);
    if (norm.smuggled) add("EN-005", 0.85, "Invisible Unicode tags carrying text");
    if (norm.bidi) add("EN-006", Math.min(0.6, 0.3 + 0.1 * norm.bidi), `${norm.bidi} text-direction override characters`);
    if (norm.mixedScript >= 2) add("EN-004", Math.min(0.75, 0.3 + 0.1 * norm.mixedScript), `${norm.mixedScript} words mixing alphabets`);
    return [...hits.values()];
  }

  return function scan(text) {
    const norm = normalize(text);
    const hits = matchRules(norm);
    const rules = 1 - hits.reduce((p, h) => p * (1 - h.score), 1);
    const classifier = classify(norm.analysisText);
    const hi = Math.max(rules, classifier);
    const combined = Math.min(1, hi + AGREEMENT_BONUS * Math.min(rules, classifier) * (1 - hi));

    const pii = detectPII(text);
    const actions = [combined >= BLOCK_AT ? "block" : combined >= FLAG_AT ? "flag" : "allow"];
    for (const e of pii) actions.push(BLOCKED_TYPES.has(e.type) ? "block" : "redact");
    const action = SEVERITY[Math.max(...actions.map(a => SEVERITY.indexOf(a)))];

    return {
      action,
      scores: {rules, classifier, combined},
      hits: hits.sort((a, b) => b.score - a.score),
      pii,
      forwarded: action === "block" ? null : redact(text, pii)
    };
  };
}
