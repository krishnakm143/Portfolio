import {describe, expect, it} from "vitest";
import {EXERCISES} from "../src/logic/exercises.js";
import {length, SIZE, solve, sub} from "../src/motion/body.js";
import {moment, partsOf, timeline} from "../src/motion/clock.js";
import {frameAt, frameOf, poseAt, posesOf} from "../src/motion/frame.js";
import {MOVES, viewOf} from "../src/motion/moves.js";
import {WORKING} from "../src/format.js";

const SPOTS = ["back", "hips", "kneeR", "elbowR", "ankleR", "handR", "shoulderR", "skull"];
const steps = Array.from({length: 11}, (_, i) => i / 10);

describe("exercise animations", () => {
  it("has one for every exercise and none too many", () => {
    expect(Object.keys(MOVES).sort()).toEqual(EXERCISES.map(({id}) => id).sort());
  });

  it.each(EXERCISES.map(({id}) => id))("%s keeps every bone its length, above the floor", id => {
    const move = MOVES[id];
    for (const [poses, slack] of [[posesOf(move, 0), 0.5], [posesOf(move, 1), 6]]) {
      for (const t of steps) {
        const joints = solve(poseAt(poses, t));
        expect(joints.miss).toBeLessThan(slack);
        for (const side of ["R", "L"]) {
          const bones = [["hip", "knee", SIZE.thigh], ["knee", "ankle", SIZE.shin], ["shoulder", "elbow", SIZE.upperArm], ["elbow", "hand", SIZE.forearm]];
          for (const [from, to, size] of bones) expect(length(sub(joints[to + side], joints[from + side]))).toBeCloseTo(size, 3);
          for (const part of ["knee", "ankle", "elbow", "hand"]) expect(joints[part + side][1]).toBeGreaterThan(0.5);
        }
        for (const prop of move.props?.(joints, t) ?? []) {
          expect(JSON.stringify(prop)).not.toContain("null");
        }
      }
    }
  });

  it("says what to do, which muscles work and what goes wrong", () => {
    for (const move of Object.values(MOVES)) {
      expect(move.say).toHaveLength(move.hold ? 1 : 2);
      expect(move.work.every(muscle => muscle in WORKING)).toBe(true);
      expect(SPOTS).toContain(move.wrong.spot);
      expect(move.wrong.text.length > 5 && move.wrong.fix.length > 5).toBe(true);
      expect([viewOf(move, "side"), viewOf(move, "front")].flat().every(Number.isFinite)).toBe(true);
    }
  });

  it("tells how to get ready in one short line", () => {
    for (const [id, {ready}] of Object.entries(MOVES)) {
      expect(ready.length, id).toBeGreaterThan(10);
      expect(ready.length, id).toBeLessThan(56);
      expect(ready, id).not.toMatch(/\.$/);
    }
  });

  it("splits a rep into the parts that move", () => {
    const [down, up] = partsOf(MOVES["barbell-squat"]);
    expect([down.start, down.seconds]).toEqual([0, 2.4]);
    expect(up.start).toBeCloseTo(2.75, 9);
    expect(partsOf(MOVES["barbell-squat"])).toHaveLength(2);
    expect(partsOf(MOVES.plank)).toHaveLength(1);
    const phases = timeline(MOVES["barbell-squat"]);
    expect(moment(phases, down.start + down.seconds - 0.001).at).toBeCloseTo(1, 3);
    expect(moment(phases, up.start + up.seconds - 0.001).at).toBeCloseTo(0, 3);
  });

  it("frames the figure without a jump while it is turned", () => {
    const move = MOVES["barbell-squat"];
    let before = frameAt(move, 30, 8);
    expect(before).toEqual(frameOf(move, 30, 8));
    for (let yaw = 31; yaw < 60; yaw += 1) {
      const now = frameAt(move, yaw, 8);
      now.forEach((value, i) => expect(Math.abs(value - before[i])).toBeLessThan(6));
      before = now;
    }
  });

  it("breathes in on the way down and out on the hard part", () => {
    const [down, , up] = timeline(MOVES["barbell-squat"]);
    expect([down.breath, up.breath]).toEqual(["Breathe in", "Breathe out"]);
    const [pull, , lower] = timeline(MOVES["pull-up"]);
    expect([pull.breath, lower.breath]).toEqual(["Breathe out", "Breathe in"]);
  });

  it("runs from start to end and back, for any moment", () => {
    const phases = timeline(MOVES["push-up"]);
    const {total} = moment(phases, 0);
    expect(moment(phases, 0).at).toBe(0);
    expect(moment(phases, 2.4).at).toBeCloseTo(1, 9);
    expect(moment(phases, total).at).toBe(0);
    expect(moment(phases, -0.1).at).toBe(0);
    for (const t of steps) expect(moment(phases, t * total * 3).at).toBeGreaterThanOrEqual(0);
    expect(moment(timeline(MOVES.plank), 99).at).toBe(0);
  });
});

it("every exercise has a picture for phones without 3D, and a grip", async () => {
  const {existsSync} = await import("node:fs");
  for (const {id} of EXERCISES) {
    expect(existsSync(new URL(`../public/moves/${id}.webp`, import.meta.url)), id).toBe(true);
    const {holds, props} = MOVES[id];
    // Open hands are the default, so only something to hold needs a grip.
    if (props && /hands|handR/.test(props)) expect(holds, id).toHaveLength(2);
  }
});
