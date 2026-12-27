import {between, solve} from "./body.js";

// Flat view of the scene from a camera that turns around the person: right, down, towards the viewer.
export function camera(yaw, pitch) {
  const [a, b] = [yaw * Math.PI / 180, pitch * Math.PI / 180];
  const [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
  return ([x, y, z]) => {
    const depth = x * sa + z * ca;
    return [x * ca - z * sa, -(y * cb - depth * sb), depth * cb + y * sb];
  };
}

const ROOM = Object.entries({skull: 15, pelvis: 14, chest: 14, kneeR: 9, kneeL: 9, ankleR: 15, ankleL: 15, elbowR: 7, elbowL: 7, handR: 9, handL: 9});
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
export function frameAt(move, yaw, pitch) {
  const blend = (value, step, make) => {
    const low = Math.floor(value / step) * step;
    const [a, b] = [make(low), make(low + step)];
    return a.map((side, i) => side + (b[i] - side) * (value - low) / step);
  };
  return blend(yaw, 15, y => blend(pitch, 4, p => frameOf(move, (y % 360 + 360) % 360, p)));
}

// The same frame for the whole rep and its mistake, so nothing jumps: left, top, right, bottom.
export function frameOf(move, yaw, pitch) {
  const frames = known.get(move) ?? new Map();
  known.set(move, frames);
  const key = `${yaw}|${pitch}`;
  if (frames.has(key)) return frames.get(key);
  const see = camera(yaw, pitch);
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  const grow = (point, r) => {
    const [x, y] = see(point);
    [box[0], box[1], box[2], box[3]] = [Math.min(box[0], x - r), Math.min(box[1], y - r), Math.max(box[2], x + r), Math.max(box[3], y + r)];
  };
  for (const share of move.wrong ? [0, 1] : [0]) {
    const poses = posesOf(move, share);
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const joints = solve(poseAt(poses, t));
      for (const [name, r] of ROOM) grow(joints[name], r);
      for (const prop of move.props?.(joints, t) ?? []) {
        if (prop.outline) prop.outline.forEach(([x, y]) => prop.z.forEach(z => grow([x, y, z], 1)));
        else if (prop.disc) grow(prop.disc, prop.r);
        else [prop.from, prop.to].forEach(point => grow(point, prop.r));
      }
    }
  }
  grow([0, 0, 0], 1);
  frames.set(key, box);
  return box;
}
