import {describe, expect, it} from "vitest";
import {ACTS, MOODS, actAt, bend, fit} from "./acts";
import {PROPS} from "./props";
import {projects} from "../content";

describe("acts", () => {
  it("has an act for every project, and a prop for every act that names one", () => {
    for (const p of projects) expect(ACTS[p.act], p.id).toBeTruthy();
    for (const a of Object.values(ACTS)) if (a.prop) expect(PROPS[a.prop], a.prop).toBeTruthy();
    expect(Object.keys(MOODS).sort()).toEqual(["allow", "block", "flag", "redact"]);
  });

  it("picks the section in the middle of the screen", () => {
    const spans = [[0, 100], [100, 300], [500, 600]];
    expect([-20, 99, 100, 400, 500, 900].map(y => actAt(y, spans))).toEqual([0, 0, 1, 1, 2, 2]);
  });
});

describe("fit", () => {
  const spots = (room, high, wide, w, h) => { const {v, y} = fit(room, high, wide, w, h), at = up => h / 2 - (up - y) / v * h; return [at(high), at(0), w / h * v]; };
  it("fills a short room exactly", () => {
    const [top, foot] = spots({top: 60, foot: 220}, 4.4, 5, 360, 640);
    expect(top).toBeCloseTo(60);
    expect(foot).toBeCloseTo(220);
  });
  it("leaves the sides in view and centres itself in a tall room", () => {
    const [top, foot, across] = spots({top: 60, foot: 660}, 4.4, 5, 360, 800);
    expect(across).toBeCloseTo(5);
    expect(top - 60).toBeCloseTo(660 - foot);
  });
});

describe("bend", () => {
  const far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
  it("keeps both arm parts at their length and reaches the target", () => {
    const [elbow, hand] = bend([0, 0, 0], [0.6, 0.8, 0.3], 0.88, 0.88, [1, -1, 0]);
    expect(far([0, 0, 0], elbow)).toBeCloseTo(0.88);
    expect(far(elbow, hand)).toBeCloseTo(0.88);
    expect(far(hand, [0.6, 0.8, 0.3])).toBeCloseTo(0);
  });
  it("stops at full stretch when the target is too far", () => {
    const [, hand] = bend([0, 0, 0], [9, 0, 0], 0.88, 0.88, [0, -1, 0]);
    expect(hand[0]).toBeCloseTo(1.758, 2);
  });
});
