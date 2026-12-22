import {describe, expect, it} from "vitest";
import {projects} from "../content";
import {shapes} from "./shapes";
import {measureRanges, stageAt} from "./stages";

describe("shapes", () => {
  it.each(Object.keys(shapes))("%s is complete and in bounds", name => {
    const data = shapes[name](3000);
    expect(data).toHaveLength(12000);
    const limit = name === "scatter" ? 2.6 : 1.3;
    for (let i = 0; i < data.length; i += 4) {
      for (let k = 0; k < 3; k += 1) expect(Math.abs(data[i + k])).toBeLessThan(limit);
      expect([0, 1]).toContain(data[i + 3]);
    }
  });

  it("exists for every project", () => {
    for (const p of projects) expect(shapes[p.shape]).toBeTypeOf("function");
  });
});

describe("stageAt", () => {
  const ranges = [{start: 400, end: 400}, {start: 1200, end: 1600}, {start: 2400, end: 2400}];
  it("clamps before the first and after the last stage", () => {
    expect(stageAt(0, ranges)).toBe(0);
    expect(stageAt(9999, ranges)).toBe(2);
  });
  it("holds inside a range and moves between ranges", () => {
    expect(stageAt(1300, ranges)).toBe(1);
    expect(stageAt(800, ranges)).toBeCloseTo(0.5);
    expect(stageAt(2000, ranges)).toBeCloseTo(1.5);
  });
  it("handles a page with no stages", () => {
    expect(stageAt(100, [])).toBe(0);
  });
  it("measures a hold as long as the section exceeds the viewport", () => {
    const el = {getBoundingClientRect: () => ({top: 100, height: 1500})};
    expect(measureRanges([el], 1000, 50)).toEqual([{start: 650, end: 1150}]);
  });
});
