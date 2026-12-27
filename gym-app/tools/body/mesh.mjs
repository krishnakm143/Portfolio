// Reads the MakeHuman base mesh and shapes and makes one figure from them, in centimetres: x ahead, y up, z to the person's right.
import {readFileSync} from "node:fs";

export const clamp = value => Math.min(1, Math.max(0, value));
export const ramp = (value, from, to) => { const t = clamp((value - from) / (to - from)); return t * t * (3 - 2 * t); };
export const minus = (a, b) => a.map((value, k) => value - b[k]);
export const plus = (a, b, k = 1) => a.map((value, i) => value + b[i] * k);
export const times = (a, b) => a.reduce((sum, value, k) => sum + value * b[k], 0);
export const size = v => Math.hypot(...v);
export const unit = v => { const long = size(v) || 1; return v.map(value => value / long); };
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const SIDES = ["R", "L"];

const DATA = `${process.argv[2]}/makehuman/data/`;
const text = name => readFileSync(DATA + name, "utf8").split("\n");
const json = name => JSON.parse(readFileSync(DATA + name, "utf8"));

const raw = [];
export const flats = [];
export const faces = {};
let group = "";
for (const line of text("3dobjs/base.obj")) {
  const [kind, ...rest] = line.trim().split(/\s+/);
  if (kind === "v") raw.push(rest.map(Number));
  else if (kind === "vt") flats.push(rest.map(Number));
  else if (kind === "g") group = rest[0];
  else if (kind === "f") (faces[group] ??= []).push(rest.map(part => part.split("/").map(number => number - 1)));
}

const shapes = new Map();
// How a shape moves each point.
export function shape(name) {
  if (shapes.has(name)) return shapes.get(name);
  const moves = new Map();
  for (const line of text(`targets/${name}.target`)) {
    if (line.startsWith("#")) continue;
    const [index, ...move] = line.trim().split(/\s+/).map(Number);
    if (move.length === 3) moves.set(index, move);
  }
  shapes.set(name, moves);
  return moves;
}

const FINGERS = [1, 2, 3, 4, 5].flatMap(finger => [1, 2, 3].map(part => `finger${finger}-${part}`));
const LIMBS = ["clavicle", "shoulder", "armA", "armB", "foreA", "foreB", "hand", ...FINGERS, "thighA", "thighB", "shinA", "shinB", "foot", "toe"];
export const bones = ["pelvis", "spine1", "spine2", "spine3", "spine4", "chest", "neck", "head", ...SIDES.flatMap(side => LIMBS.map(name => name + side))];
export const boneOf = name => bones.indexOf(name);
const NAMES = {
  clavicle: "clavicle", shoulder01: "shoulder", upperarm01: "armA", upperarm02: "armB", lowerarm01: "foreA", lowerarm02: "foreB", wrist: "hand",
  upperleg01: "thighA", upperleg02: "thighB", lowerleg01: "shinA", lowerleg02: "shinB", foot: "foot"
};
function boneFor(name) {
  const [base, side = ""] = name.split(".");
  if (base === "root" || base === "pelvis") return "pelvis";
  if (/^spine0[1-5]$/.test(base)) return ["chest", "spine4", "spine3", "spine2", "spine1"][base.at(-1) - 1];
  if (base === "breast") return "spine4";
  if (/^neck0[12]$/.test(base)) return "neck";
  if (base.startsWith("metacarpal")) return `hand${side}`;
  if (base.startsWith("finger")) return base + side;
  if (base.startsWith("toe")) return `toe${side}`;
  return NAMES[base] ? NAMES[base] + side : "head";
}
// How much each bone moves each point.
export const weights = raw.map(() => new Map());
for (const [name, list] of Object.entries(json("rigs/default_weights.mhw").weights)) {
  const bone = boneOf(boneFor(name));
  for (const [index, weight] of list) weights[index].set(bone, (weights[index].get(bone) ?? 0) + weight);
}
export const share = (point, names) => names.reduce((sum, name) => sum + (weights[point].get(boneOf(name)) ?? 0), 0);

const rig = json("rigs/default.mhskel");
function jointsOf(points) {
  const spot = name => {
    const list = rig.joints[name];
    return [0, 1, 2].map(axis => list.reduce((sum, index) => sum + points[index][axis], 0) / list.length);
  };
  const [head, tail] = [bone => spot(rig.bones[bone].head), bone => spot(rig.bones[bone].tail)];
  const joints = {
    hipR: head("upperleg01.R"), kneeR: head("lowerleg01.R"), ankleR: head("foot.R"), ballR: head("toe2-1.R"), toeR: tail("toe2-3.R"),
    shoulderR: head("upperarm01.R"), elbowR: head("lowerarm01.R"), wristR: head("wrist.R"), clavicleR: head("clavicle.R"),
    neck: head("neck01"), head: head("neck03"), spine: ["spine05", "spine04", "spine03", "spine02", "spine01"].map(head),
    fingersR: [1, 2, 3, 4, 5].map(finger => [1, 2, 3].map(part => head(`finger${finger}-${part}.R`)).concat([tail(`finger${finger}-3.R`)]))
  };
  for (const [key, value] of Object.entries(joints)) {
    if (key.endsWith("R")) joints[`${key.slice(0, -1)}L`] = Array.isArray(value[0]) ? value.map(row => row.map(([x, y, z]) => [x, y, -z])) : [value[0], value[1], -value[2]];
  }
  return joints;
}

// Every point of the body made of `mixed` shapes, with its joints. The figures are equally tall, because the poses are made for one height.
export function makeFigure(mixed, tall) {
  const body = raw.map(point => [...point]);
  for (const [name, part] of mixed) for (const [index, move] of shape(name)) move.forEach((value, axis) => { body[index][axis] += value * part; });
  // MakeHuman: decimetres, z ahead, x to the person's left.
  let points = body.map(([x, y, z]) => [z * 10, y * 10, -x * 10]);
  let joints = jointsOf(points);
  const own = joints.shoulderR[1] - joints.ankleR[1];
  if (tall) {
    const k = tall / own;
    points = points.map(point => point.map(value => value * k));
    joints = jointsOf(points);
  }
  return {points, joints, tall: tall ?? own};
}

export function normalsOf(spots, index) {
  const sums = spots.map(() => [0, 0, 0]);
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [spots[index[i]], spots[index[i + 1]], spots[index[i + 2]]];
    const way = cross(minus(b, a), minus(c, a));
    for (let k = 0; k < 3; k++) way.forEach((value, axis) => { sums[index[i + k]][axis] += value; });
  }
  return sums.map(unit);
}

export function neighbours(count, index) {
  const near = Array.from({length: count}, () => new Set());
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = index.slice(i, i + 3);
    near[a].add(b).add(c); near[b].add(a).add(c); near[c].add(a).add(b);
  }
  return near.map(set => [...set]);
}

// Numbers or points, evened out between neighbours.
export function smooth(values, near, times) {
  let now = values;
  for (let i = 0; i < times; i++) {
    now = now.map((value, at) => {
      const list = near[at];
      if (!list.length) return value;
      if (Array.isArray(value)) return value.map((own, axis) => own / 2 + list.reduce((sum, other) => sum + now[other][axis], 0) / list.length / 2);
      return value / 2 + list.reduce((sum, other) => sum + now[other], 0) / list.length / 2;
    });
  }
  return now;
}
