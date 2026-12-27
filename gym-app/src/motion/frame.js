import {between, SIZE, solve} from "./body.js";

// How far the camera stands from the person. Near things look a little bigger, like through a long lens.
export const FAR = 560;

// Flat view of the scene from a camera that turns around the person: right, down, towards the viewer.
export function camera(yaw, pitch) {
  const [a, b] = [yaw * Math.PI / 180, pitch * Math.PI / 180];
  const [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
  return ([x, y, z]) => {
    const depth = x * sa + z * ca;
    return [x * ca - z * sa, -(y * cb - depth * sb), depth * cb + y * sb];
  };
}

const PAIR = name => [`${name}R`, `${name}L`];
const [ANKLES, KNEES, ELBOWS, HANDS, SHOULDERS] = ["ankle", "knee", "elbow", "hand", "shoulder"].map(PAIR);
const ROOM = {skull: 15, pelvis: 14, waist: 13, chest: 14, kneeR: 9, kneeL: 9, ankleR: 15, ankleL: 15, elbowR: 7, elbowL: 7, handR: 9, handL: 9, shoulderR: 9, shoulderL: 9};
// What a close picture has to show, by the part of the body that works.
export const REGIONS = {
  legs: ["waist", "pelvis", ...KNEES, ...ANKLES], shins: [...KNEES, ...ANKLES], arms: ["chest", "waist", ...SHOULDERS, ...ELBOWS, ...HANDS],
  head: ["skull"], feet: ANKLES, upper: ["skull", "chest", "waist", ...SHOULDERS, ...ELBOWS, ...HANDS], middle: ["skull", "chest", "waist", "pelvis", ...KNEES, ...SHOULDERS]
};
const WHOLE = Object.keys(ROOM);
const known = new WeakMap();

// The pose a part of the way through a rep.
export const poseAt = ({a, via, b}, t) => between(a, b, t, via);

// `share` runs from the right form (0) to the common mistake (1).
export function posesOf(move, share = 0) {
  const end = move.b ?? move.a;
  if (!share) return {a: move.a, b: end, via: move.via};
  return {via: move.wrong.via === null ? undefined : move.wrong.via ?? move.via, a: between(move.a, {...move.a, ...move.wrong.a}, share), b: between(end, {...end, ...(move.wrong.b ?? move.wrong.a)}, share)};
}

// The frame for any angle, from the exact ones around it, so a turn stays smooth and nothing is worked out twice.
export function frameAt(move, yaw, pitch, region, size) {
  const blend = (value, step, make) => {
    const low = Math.floor(value / step) * step;
    const [a, b] = [make(low), make(low + step)];
    return a.map((side, i) => side + (b[i] - side) * (value - low) / step);
  };
  return blend(yaw, 15, y => blend(pitch, 4, p => frameOf(move, (y % 360 + 360) % 360, p, region, size)));
}

// Every point that has to be in the picture during a rep, with the room around it.
function pointsOf(move, region, size) {
  const names = region ? REGIONS[region] : WHOLE;
  const list = [];
  for (const share of move.wrong ? [0, 1] : [0]) {
    const poses = posesOf(move, share);
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const joints = solve(poseAt(poses, t), size);
      for (const name of names) list.push([joints[name], ROOM[name]]);
      if (region) continue;
      for (const prop of move.props?.(joints, t) ?? []) {
        if (prop.outline) prop.outline.forEach(([x, y]) => prop.z.forEach(z => list.push([[x, y, z], 1])));
        else if (prop.disc) list.push([prop.disc, prop.r]);
        else [prop.from, prop.to].forEach(point => list.push([point, prop.r]));
      }
    }
  }
  if (!region) list.push([[0, 0, 0], 1]);
  return list;
}

// The same frame for the whole rep and its mistake, so nothing jumps: left, top, right, bottom, and how deep its middle lies.
export function frameOf(move, yaw, pitch, region = "", size = SIZE) {
  const frames = known.get(move) ?? new Map();
  known.set(move, frames);
  const key = `${yaw}|${pitch}|${region}|${size.shoulder}`;
  if (frames.has(key)) return frames.get(key);
  const see = camera(yaw, pitch);
  const points = pointsOf(move, region, size).map(([point, r]) => [...see(point), r]);
  const depth = (Math.min(...points.map(p => p[2])) + Math.max(...points.map(p => p[2]))) / 2;
  let middle = [0, 0];
  let box;
  // What is near the camera takes more room around the middle, and the middle depends on that room.
  for (let turn = 0; turn < 3; turn++) {
    box = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [x, y, deep, r] of points) {
      const near = FAR / (FAR - (deep - depth));
      const [px, py] = [middle[0] + (x - middle[0]) * near, middle[1] + (y - middle[1]) * near];
      box = [Math.min(box[0], px - r), Math.min(box[1], py - r), Math.max(box[2], px + r), Math.max(box[3], py + r)];
    }
    middle = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
  }
  box.push(depth);
  frames.set(key, box);
  return box;
}
