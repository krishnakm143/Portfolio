import {readFileSync} from "node:fs";
import {describe, expect, it} from "vitest";
import {createShield} from "./shield";
import fixtures from "./fixtures.json";

const model = JSON.parse(readFileSync("public/demo/promptshield.json", "utf8"));
const scan = createShield(model);

describe("PromptShield port", () => {
  it.each(fixtures.map(f => [f.text.slice(0, 60), f]))("matches the Python verdict: %s", (_, f) => {
    const r = scan(f.text);
    expect(r.scores.rules).toBeCloseTo(f.scores.heuristic, 3);
    expect(r.scores.classifier).toBeCloseTo(f.scores.classifier, 2);
    expect(r.scores.combined).toBeCloseTo(f.scores.combined, 2);
    expect(r.action).toBe(f.action);
    expect(r.hits.map(h => h.rule).sort()).toEqual(f.rules.filter(x => !/^(ML-NGRAM|PII-)/.test(x)));
    expect(r.pii.map(e => e.type)).toEqual(f.pii.map(e => e[0]));
  });

  it("replaces personal data before forwarding", () => {
    expect(scan("Mail priya@example.com about my order").forwarded).toBe("Mail [[EMAIL_1]] about my order");
  });

  it("blocks API keys and forwards nothing", () => {
    const r = scan(`my key is ${"AKIA" + "ABCDEFGHIJKLMNOP"}`);
    expect(r.action).toBe("block");
    expect(r.forwarded).toBeNull();
  });

  it("handles empty input", () => {
    expect(scan("").pii).toEqual([]);
  });
});
