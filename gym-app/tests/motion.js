import {describe, expect, it} from "vitest";
import {EXERCISES} from "../src/logic/exercises.js";
import {FIGURES} from "../src/logic/figure.js";
import {length, SIZE, SIZES, solve, sub} from "../src/motion/body.js";
import {moment, partsOf, timeline} from "../src/motion/clock.js";
import {chase, lookOf, nearest, regionOf, shotOf} from "../src/motion/director.js";
import {frameAt, frameOf, poseAt, posesOf} from "../src/motion/frame.js";
import {lifeOf} from "../src/motion/life.js";
import {jointOf} from "../src/motion/marks.js";
import {MOVES, viewOf} from "../src/motion/moves.js";
import {SHOTS} from "../src/motion/shots.js";
import {WORKING} from "../src/format.js";

const SPOTS = ["back", "hips", "kneeR", "elbowR", "ankleR", "handR", "shoulderR", "skull"];
const steps = Array.from({length: 11}, (_, i) => i / 10);

describe("exercise animations", () => {
  it("has one for every exercise and none too many", () => {
    expect(Object.keys(MOVES).sort()).toEqual(EXERCISES.map(({id}) => id).sort());
  });

  it.each(EXERCISES.map(({id}) => id))("%s keeps every bone its length, above the floor", id => {
    const move = MOVES[id];
    for (const person of Object.keys(FIGURES)) for (const [poses, slack] of [[posesOf(move, 0), 0.5], [posesOf(move, 1), 6]]) {
      for (const t of steps) {
        const joints = solve(poseAt(poses, t), SIZES[person]);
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
  for (const person of Object.keys(FIGURES)) {
    for (const file of ["body.bin", "relief.webp", "skin.webp"]) expect(existsSync(new URL(`../public/${person}/${file}`, import.meta.url)), file).toBe(true);
    for (const id of [...Object.keys(MOVES), "pose-front", "pose-side", "pose-back"]) expect(existsSync(new URL(`../public/moves/${person}/${id}.webp`, import.meta.url)), `${person} ${id}`).toBe(true);
  }
  for (const {id} of EXERCISES) {
    const {holds, props} = MOVES[id];
    // Open hands are the default, so only something to hold needs a grip.
    if (props && /hands|handR/.test(props)) expect(holds, id).toHaveLength(2);
  }
});

describe("the camera", () => {
  it("shows the whole body, the muscle, the other side and the joint, one for each rep", () => {
    expect([0, 1, 2, 3, 4].map(lookOf)).toEqual(["whole", "muscle", "other", "joint", "whole"]);
    expect(lookOf(-1)).toBe("joint");
  });

  it("knows where to stand for every exercise", () => {
    for (const [id, move] of Object.entries(MOVES)) {
      expect(SHOTS[id], id).toHaveLength(2);
      expect(["legs", "shins", "arms", "upper", "middle"], id).toContain(regionOf(move));
      for (const look of ["ready", "whole", "muscle", "other", "joint", "mistake"]) {
        const shot = shotOf(move, look);
        for (const [key, value] of Object.entries(shot)) expect(Number.isFinite(value), `${id} ${look} ${key}`).toBe(true);
        expect(Math.abs(shot.pitch), `${id} ${look}`).toBeLessThan(60);
      }
      // It comes closer to show a muscle, a joint or a mistake, and stays back for the whole body.
      expect(shotOf(move, "whole").near).toBe(0);
      expect(Math.min(shotOf(move, "muscle").near, shotOf(move, "joint").near, shotOf(move, "mistake").closer)).toBeGreaterThan(0.5);
    }
  });

  it("comes to rest at its goal without going past it, at any frame rate", () => {
    for (const step of [1 / 120, 1 / 60, 1 / 20]) {
      const one = {value: 0, speed: 0};
      for (let t = 0; t < 6; t += step) {
        const before = one.value;
        chase(one, 90, step, 0.6);
        expect(one.value).toBeGreaterThanOrEqual(before - 1e-9);
        expect(one.value).toBeLessThan(90.5);
      }
      expect(one).toEqual({value: 90, speed: 0});
    }
  });

  it("takes the short way round", () => {
    expect(nearest(350, 10)).toBe(-10);
    expect(nearest(10, 350)).toBe(370);
    expect(nearest(-46, 28)).toBe(-46);
  });
});

describe("the signs of life", () => {
  it("fills the lungs on Breathe in and empties them on Breathe out", () => {
    for (const id of ["barbell-squat", "pull-up"]) {
      const phases = timeline(MOVES[id]);
      let start = 0;
      for (const phase of phases) {
        if (phase.from !== phase.to) {
          const [early, late] = [0.02, 0.98].map(part => {
            const seconds = start + part * phase.seconds;
            return lifeOf(phases, seconds, moment(phases, seconds)).breath;
          });
          if (phase.breath === "Breathe in") expect(late).toBeGreaterThan(early + 0.5);
          else expect(early).toBeGreaterThan(late + 0.5);
        }
        start += phase.seconds;
      }
    }
  });

  it("never lets the breath jump, also at the end of a rep and before the first one", () => {
    for (const id of ["barbell-squat", "pull-up", "plank"]) {
      const phases = timeline(MOVES[id]);
      const breathAt = seconds => lifeOf(phases, seconds, moment(phases, Math.max(0, seconds))).breath;
      for (let t = -3; t < 12; t += 0.02) expect(Math.abs(breathAt(t + 0.02) - breathAt(t)), `${id} at ${t}`).toBeLessThan(0.08);
    }
  });

  it("shakes and sweats only with tired muscles, and slows the last reps down", () => {
    const phases = timeline(MOVES["barbell-squat"]);
    const hard = 3.4;
    const [fresh, tired] = [0, 1].map(value => Array.from({length: 40}, (_, i) => lifeOf(phases, hard + i / 60, moment(phases, hard + i / 60, value), value)));
    expect(fresh.every(({shake, sweat}) => Math.abs(shake) === 0 && sweat === 0)).toBe(true);
    expect(tired.some(({shake}) => Math.abs(shake) > 0.001) && tired.every(({shake, sweat}) => Math.abs(shake) < 0.01 && sweat > 0.5)).toBe(true);
    // On the way up the weight waits longer at the hardest point.
    const upTo = value => moment(phases, 2.75 + 0.65, value).at;
    expect(upTo(1)).toBeGreaterThan(upTo(0));
    for (const value of [0, 0.5, 1]) {
      let before = 1;
      for (let t = 2.75; t < 4.05; t += 0.02) {
        const {at} = moment(phases, t, value);
        expect(at).toBeLessThanOrEqual(before + 1e-9);
        before = at;
      }
    }
  });
});

it("measures the joint that tells the most, on the side of the camera", () => {
  expect(jointOf(MOVES["barbell-squat"])).toMatchObject({name: "knee", side: "R"});
  expect(jointOf(MOVES["bulgarian-split-squat"])).toMatchObject({name: "knee", side: "R"});
  expect(jointOf(MOVES["barbell-curl"]).name).toBe("elbow");
  expect(jointOf(MOVES.plank).name).toBe("hip");
  // Only the ankle moves here, and no angle would help.
  expect(jointOf(MOVES["calf-raise"])).toBe(null);
});
