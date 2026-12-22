import {describe, expect, it} from "vitest";
import {cameraAt, framed, poseOf, STOPS} from "./path";
import {measureRanges, stageAt} from "./stages";

const keys = ["outside", "door", "job0", "job1", "mori", "shield", "library", "terrace"];
const dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

describe("camera path", () => {
  it("sits exactly on a stop at whole stages", () => {
    keys.forEach((k, i) => {
      const v = cameraAt(i, keys);
      expect(dist(v.pos, poseOf(k).pos)).toBeLessThan(1e-6);
    });
  });

  it("opens the door and flashes white only between the door and the hallway", () => {
    expect(cameraAt(0.5, keys).door).toBe(0);
    expect(cameraAt(1.3, keys).door).toBeGreaterThan(0.5);
    expect(cameraAt(1.5, keys).flash).toBeCloseTo(1, 5);
    expect(cameraAt(1.1, keys).flash).toBe(0);
    expect(cameraAt(2.5, keys).flash).toBe(0);
    expect(cameraAt(1.4, keys).inside).toBe(false);
    expect(cameraAt(1.6, keys).inside).toBe(true);
  });

  it("moves without jumps except at the door's cut", () => {
    let prev = cameraAt(0, keys).pos;
    for (let s = 0.01; s <= keys.length - 1; s += 0.01) {
      const p = cameraAt(s, keys).pos;
      const cut = s > 1.49 && s < 1.51;
      if (!cut) expect(dist(p, prev)).toBeLessThan(1.2);
      prev = p;
    }
  });

  it("frames a wall object on one side on wide screens and centred on phones", () => {
    const wide = framed({at: [0, 1.6, 0], normal: [1, 0, 0], dist: 3, side: -1}, false);
    const phone = framed({at: [0, 1.6, 0], normal: [1, 0, 0], dist: 3, side: -1}, true);
    expect(wide.pos[2]).toBeLessThan(0); // shifted to the viewer's right, so the object sits left
    expect(phone.pos[2]).toBeCloseTo(0);
    expect(phone.pos[0]).toBeGreaterThan(wide.pos[0]);
  });

  it("has a pose for every stop", () => {
    for (const k of Object.keys(STOPS)) {
      const {pos, look} = poseOf(k, false);
      expect(pos.every(Number.isFinite) && look.every(Number.isFinite)).toBe(true);
    }
  });
});

describe("stages", () => {
  it("holds a tall section and blends between sections", () => {
    const el = (top, height) => ({getBoundingClientRect: () => ({top, height})});
    const ranges = measureRanges([el(0, 2000), el(3000, 2000)], 1000, 0);
    expect(stageAt(800, ranges)).toBe(0);
    expect(stageAt(1500, ranges)).toBe(0);
    expect(stageAt(2500, ranges)).toBeCloseTo(0.5);
    expect(stageAt(3600, ranges)).toBe(1);
  });
});
