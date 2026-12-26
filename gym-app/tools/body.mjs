// Builds public/body.bin and public/body.webp, the 3D person that shows every exercise, from the MakeHuman base mesh and shapes.
// Those files are CC0 (public domain): https://github.com/makehumancommunity/makehuman
// Run: node tools/body.mjs <folder of a makehuman checkout>   (needs ffmpeg for the picture)
import {spawnSync} from "node:child_process";
import {readFileSync, writeFileSync} from "node:fs";

const clamp = value => Math.min(1, Math.max(0, value));
const ramp = (value, from, to) => { const t = clamp((value - from) / (to - from)); return t * t * (3 - 2 * t); };

const DATA = `${process.argv[2]}/makehuman/data/`;
const text = name => readFileSync(DATA + name, "utf8").split("\n");

const raw = [];
const flats = [];
const faces = {};
let group = "";
for (const line of text("3dobjs/base.obj")) {
  const [kind, ...rest] = line.trim().split(/\s+/);
  if (kind === "v") raw.push(rest.map(Number));
  else if (kind === "vt") flats.push(rest.map(Number));
  else if (kind === "g") group = rest[0];
  else if (kind === "f") (faces[group] ??= []).push(rest.map(part => part.split("/").map(number => number - 1)));
}

function shape(name) {
  const moves = new Map();
  for (const line of text(`targets/${name}.target`)) {
    if (line.startsWith("#")) continue;
    const [index, ...move] = line.trim().split(/\s+/).map(Number);
    if (move.length === 3) moves.set(index, move);
  }
  return moves;
}

const macro = "macrodetails/";
const mixed = [
  ...["african", "asian", "caucasian"].map(kind => [`${macro}${kind}-male-young`, 1 / 3]),
  [`${macro}universal-male-young-maxmuscle-averageweight`, 0.86],
  [`${macro}universal-male-young-averagemuscle-averageweight`, 0.14],
  [`${macro}proportions/male-young-maxmuscle-averageweight-idealproportions`, 1],
  ["torso/torso-muscle-pectoral-incr", 0.25],
  ["stomach/stomach-tone-incr", 0.6],
  ["l", "r"].flatMap(side => [[`armslegs/${side}-upperarm-shoulder-muscle-incr`, 0.3], [`armslegs/${side}-lowerleg-muscle-incr`, 0.25]])
].flatMap(item => Array.isArray(item[0]) ? item : [item]);
const body = raw.map(point => [...point]);
for (const [name, share] of mixed) for (const [index, move] of shape(name)) move.forEach((value, axis) => { body[index][axis] += value * share; });

// MakeHuman: decimetres, z ahead, x to the person's left. The app: centimetres, x ahead, z to the person's right.
const turned = ([x, y, z]) => [z * 10, y * 10, -x * 10];
const points = body.map(turned);

const rig = JSON.parse(readFileSync(`${DATA}rigs/default.mhskel`, "utf8"));
const spot = name => {
  const list = rig.joints[name];
  return [0, 1, 2].map(axis => list.reduce((sum, index) => sum + points[index][axis], 0) / list.length);
};
const head = bone => spot(rig.bones[bone].head);
const tail = bone => spot(rig.bones[bone].tail);

// The bones the app moves. Right is "R" and z is above 0 there.
const SIDES = ["R", "L"];
const FINGERS = [1, 2, 3, 4, 5].flatMap(finger => [1, 2, 3].map(part => `finger${finger}-${part}`));
const LIMBS = ["clavicle", "shoulder", "armA", "armB", "foreA", "foreB", "hand", ...FINGERS, "thighA", "thighB", "shinA", "shinB", "foot", "toe"];
const bones = ["pelvis", "spine1", "spine2", "spine3", "spine4", "chest", "neck", "head", ...SIDES.flatMap(side => LIMBS.map(name => name + side))];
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
const weights = points.map(() => new Map());
for (const [name, list] of Object.entries(JSON.parse(readFileSync(`${DATA}rigs/default_weights.mhw`, "utf8")).weights)) {
  const bone = bones.indexOf(boneFor(name));
  for (const [index, weight] of list) weights[index].set(bone, (weights[index].get(bone) ?? 0) + weight);
}

const joints = {
  hipR: head("upperleg01.R"), kneeR: head("lowerleg01.R"), ankleR: head("foot.R"), ballR: head("toe2-1.R"), toeR: tail("toe2-3.R"),
  shoulderR: head("upperarm01.R"), elbowR: head("lowerarm01.R"), wristR: head("wrist.R"), clavicleR: head("clavicle.R"),
  neck: head("neck01"), head: head("neck03"), spine: ["spine05", "spine04", "spine03", "spine02", "spine01"].map(head),
  fingersR: [1, 2, 3, 4, 5].map(finger => [1, 2, 3].map(part => head(`finger${finger}-${part}.R`)).concat([tail(`finger${finger}-3.R`)]))
};
for (const [key, value] of Object.entries(joints)) {
  if (key.endsWith("R")) joints[`${key.slice(0, -1)}L`] = Array.isArray(value[0]) ? value.map(row => row.map(([x, y, z]) => [x, y, -z])) : [value[0], value[1], -value[2]];
}

// Only the body and the eyes are drawn. Quads become two triangles.
const used = new Map();
const index = [];
for (const face of [...faces.body, ...faces["helper-l-eye"], ...faces["helper-r-eye"]]) {
  const [a, b, c, d] = face.map(([point]) => used.get(point) ?? (used.set(point, used.size), used.size - 1));
  index.push(a, b, c);
  if (d !== undefined) index.push(a, c, d);
}
const order = [...used.keys()];
const place = order.map(point => points[point]);
const near = place.map(() => new Set());
for (let i = 0; i < index.length; i += 3) {
  const [a, b, c] = index.slice(i, i + 3);
  near[a].add(b).add(c); near[b].add(a).add(c); near[c].add(a).add(b);
}
const smooth = (values, times) => {
  let now = values;
  for (let i = 0; i < times; i++) {
    now = now.map((value, at) => {
      const list = [...near[at]];
      if (Array.isArray(value)) return value.map((own, axis) => own / 2 + list.reduce((sum, other) => sum + now[other][axis], 0) / list.length / 2);
      return value / 2 + list.reduce((sum, other) => sum + now[other], 0) / list.length / 2;
    });
  }
  return now;
};
function normals(spots) {
  const sums = spots.map(() => [0, 0, 0]);
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [spots[index[i]], spots[index[i + 1]], spots[index[i + 2]]];
    const [u, v] = [b.map((value, k) => value - a[k]), c.map((value, k) => value - a[k])];
    const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    for (let k = 0; k < 3; k++) cross.forEach((value, axis) => { sums[index[i + k]][axis] += value; });
  }
  return sums.map(sum => sum.map(value => value / (Math.hypot(...sum) || 1)));
}
const boneOf = name => bones.indexOf(name);
const share = (at, names) => names.reduce((sum, name) => sum + (weights[order[at]].get(boneOf(name)) ?? 0), 0);
const floor = Math.min(...place.map(([, y]) => y));
const isFoot = place.map((_, at) => share(at, ["footR", "footL", "toeR", "toeL"]));

// How strongly each point belongs to a muscle, from the shapes that grow that muscle.
const way = normals(place);
const grows = names => {
  const sizes = new Map();
  for (const name of names) for (const [point, move] of shape(name)) sizes.set(point, Math.max(sizes.get(point) ?? 0, Math.hypot(...move)));
  const list = order.map(point => sizes.get(point) ?? 0);
  const most = [...list].sort((a, b) => b - a)[Math.floor(list.filter(Boolean).length * 0.06)];
  return list.map(value => clamp(value / most));
};
const both = name => [`armslegs/l-${name}`, `armslegs/r-${name}`];
const [upperArm, upperLeg, lowerLeg] = [grows(both("upperarm-muscle-incr")), grows(both("upperleg-muscle-incr")), grows(both("lowerleg-muscle-incr"))];
const unit = v => v.map(value => value / Math.hypot(...v));
// Which side of a limb a point is on: 1 is the front (the side the elbow or knee opens to), -1 the back.
function facing(at, from, to, front) {
  const side = place[at][2] > 0 ? "R" : "L";
  const [a, b] = [joints[from + side], joints[to + side]];
  const axis = unit(b.map((value, k) => value - a[k]));
  const lead = side === "R" ? front : [front[0], front[1], -front[2]];
  const along = lead.reduce((sum, value, k) => sum + value * axis[k], 0);
  const flat = unit(lead.map((value, k) => value - axis[k] * along));
  const off = place[at].map((value, k) => value - a[k]);
  const far = off.reduce((sum, value, k) => sum + value * axis[k], 0);
  const out = off.map((value, k) => value - axis[k] * far);
  return {turn: out.reduce((sum, value, k) => sum + value * flat[k], 0) / (Math.hypot(...out) || 1), far: far / Math.hypot(...b.map((value, k) => value - a[k]))};
}
const armFront = unit(joints.wristR.map((value, k) => value - joints.elbowR[k]));
const arm = place.map((_, at) => facing(at, "shoulder", "elbow", armFront));
const thigh = place.map((_, at) => facing(at, "hip", "knee", [1, 0, 0]));
const [chestTop, hips] = [joints.shoulderR[1], joints.hipR[1]];
const isArm = place.map((_, at) => share(at, SIDES.flatMap(side => ["armA", "armB"].map(name => name + side))));
const isThigh = place.map((_, at) => share(at, SIDES.flatMap(side => ["thighA", "thighB", "shinA"].map(name => name + side))));
const isTorso = place.map((_, at) => share(at, ["pelvis", "spine1", "spine2", "spine3", "spine4", "chest", "clavicleR", "clavicleL", "shoulderR", "shoulderL", "neck"]));
const torso = grows(["torso/torso-muscle-dorsi-incr"]);
const glute = grows(["buttocks/buttocks-volume-incr"]);
const outward = place.map(([x, y, z], at) => facing(at, "shoulder", "elbow", [0, 0.5, 1]).turn);
// The shoulder muscle comes down to a point on the outside of the arm, so the arm muscles start lower there.
const armStart = at => 0.12 + 0.36 * ramp(outward[at], 0.1, 1);
const MUSCLES = {
  chest: grows(["torso/torso-muscle-pectoral-incr"]),
  back: place.map(([x, y, z], at) => Math.max(torso[at] * ramp(-way[at][0], -0.35, 0.1), isTorso[at] * ramp(-way[at][0], 0.05, 0.45) * ramp(y, hips + 8, hips + 18) * (1 - ramp(y, chestTop + 8, chestTop + 13)))),
  shoulders: grows(both("upperarm-shoulder-muscle-incr")),
  biceps: place.map((_, at) => isArm[at] * ramp(arm[at].turn, 0.0, 0.3) * ramp(arm[at].far - armStart(at), 0.0, 0.14) * (1 - ramp(arm[at].far, 0.93, 1.05))),
  triceps: place.map((_, at) => isArm[at] * ramp(-arm[at].turn, -0.05, 0.25) * ramp(arm[at].far - armStart(at), 0.0, 0.14) * (1 - ramp(arm[at].far, 0.88, 1))),
  abs: place.map(([x, y, z], at) => isTorso[at] * ramp(way[at][0], 0.3, 0.6) * ramp(y, hips - 1, hips + 4) * (1 - ramp(y, chestTop - 21, chestTop - 16)) * (1 - ramp(Math.abs(z), 8, 11))),
  quads: place.map((_, at) => isThigh[at] * ramp(thigh[at].turn, -0.1, 0.25) * ramp(thigh[at].far, 0.12, 0.3) * (1 - ramp(thigh[at].far, 0.9, 1))),
  hams: place.map((_, at) => isThigh[at] * ramp(-thigh[at].turn, 0.15, 0.45) * ramp(thigh[at].far, 0.25, 0.4) * (1 - ramp(thigh[at].far, 0.92, 1.02))),
  glutes: glute.map((value, at) => value * ramp(-way[at][0], -0.25, 0.15)),
  calves: lowerLeg.map((value, at) => value * ramp(-way[at][0], -0.3, 0.2))
};
const names = Object.keys(MUSCLES);
const masks = names.map(name => smooth(MUSCLES[name], 2));

// Light that reaches a point: every other point takes a little of its sky away.
const area = place.map(() => 0);
for (let i = 0; i < index.length; i += 3) {
  const [a, b, c] = [place[index[i]], place[index[i + 1]], place[index[i + 2]]];
  const [u, v] = [b.map((value, k) => value - a[k]), c.map((value, k) => value - a[k])];
  const size = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 6;
  for (let k = 0; k < 3; k++) area[index[i + k]] += size;
}
const placeWay = way;
const shade = place.map(([x, y, z], at) => {
  const [nx, ny, nz] = placeWay[at];
  let dark = 0;
  for (let other = 0; other < place.length; other++) {
    const [dx, dy, dz] = [place[other][0] - x, place[other][1] - y, place[other][2] - z];
    const far = dx * dx + dy * dy + dz * dz;
    if (far < 0.3 || far > 700) continue;
    const size = Math.sqrt(far);
    const seen = (dx * nx + dy * ny + dz * nz) / size;
    if (seen < 0.05) continue;
    const faces = -(dx * placeWay[other][0] + dy * placeWay[other][1] + dz * placeWay[other][2]) / size;
    if (faces > 0) dark += seen * faces * area[other] / (Math.PI * far + area[other]);
  }
  return Math.exp(-dark * 1.5);
});
const [fine, wide] = [smooth(place, 3), smooth(place, 9)];
const ridge = smooth(place.map((spot, at) => spot.reduce((sum, value, axis) => sum + ((value - fine[at][axis]) * 1.4 + (value - wide[at][axis]) * 0.35) * way[at][axis], 0)), 1);
const light = smooth(shade, 1).map((value, at) => clamp(value * 0.86 + ridge[at] * 0.35));

// Fine lines between muscles, drawn as curves: [points, width, depth] in centimetres.
// On the trunk a point is [distance from the middle, height]. On a limb it is [angle around it, share of its length]:
// 0 degrees is the front, 90 the outside, 180 the back, -90 the inside.
const FRONT = [
  [[[0, 57], [0, 42]], 0.9, 0.35], [[[0, 41], [0, 25.5]], 0.8, 0.4], [[[0, 22], [0, 14]], 0.7, 0.15],
  [[[0.6, 36.6], [3.5, 37], [6.6, 38]], 0.6, 0.34], [[[0.6, 31.2], [3.5, 31.2], [7, 32]], 0.6, 0.34], [[[0.6, 25.8], [3.5, 25.8], [7, 26.4]], 0.6, 0.3],
  [[[6.4, 39], [7.6, 34], [7.8, 28], [6.8, 21], [4, 13.5]], 0.9, 0.36],
  [[[1.2, 42.6], [5, 40.3], [9.5, 40.4], [14.5, 43.4], [18.5, 48]], 0.9, 0.42],
  [[[7, 60.4], [14, 58.8], [19.4, 54.5], [21.4, 50.5]], 0.9, 0.34], [[[2.4, 59.2], [9, 60.8], [16, 62]], 0.7, -0.2],
  [[[13.4, 44], [16.6, 41]], 0.7, 0.28], [[[12.6, 40.4], [15.6, 37.4]], 0.7, 0.28], [[[11.8, 36.8], [14.2, 34]], 0.7, 0.24],
  [[[14, 24.5], [10.5, 18.5], [5.5, 11]], 1, 0.36], [[[4, 57], [10, 54.5], [18, 53]], 1.2, 0.1]
];
const BACK = [
  [[[0, 63], [0, 44], [0, 27]], 1.1, 0.42], [[[3.6, 44], [4.6, 36], [4.2, 27.5]], 1, 0.26],
  [[[0.8, 35.5], [4.5, 44], [9, 51.5], [14, 57], [19, 60]], 0.9, 0.36], [[[6.5, 50], [11, 47.4], [16.5, 48.6], [20, 51.5]], 0.9, 0.34],
  [[[10, 55], [15, 52.6], [20, 53.6]], 0.8, 0.26], [[[13.5, 58.4], [18.5, 56.4], [23, 51.5]], 0.9, 0.36],
  [[[2.8, 28.5], [6.5, 31.5], [10.5, 36.5], [12.6, 41]], 1, 0.3], [[[1.2, 25.5], [6, 25.6], [12, 27.5]], 1, 0.2]
];
const LIMB = {
  thigh: [
    [[[26, 0.24], [27, 0.55], [18, 0.82]], 0.9, 0.36], [[[-18, 0.3], [-24, 0.55], [-20, 0.78]], 0.9, 0.36], [[[30, 0.06], [0, 0.26], [-48, 0.52], [-88, 0.86]], 0.9, 0.3],
    [[[92, 0.2], [96, 0.6], [84, 0.92]], 1.1, 0.34], [[[-20, 0.78], [-55, 0.93]], 0.8, 0.3], [[[18, 0.82], [50, 0.94]], 0.8, 0.26],
    [[[176, 0.36], [180, 0.65], [184, 0.9]], 1, 0.36], [[[-118, 0.3], [-124, 0.6], [-140, 0.92]], 1, 0.3]
  ],
  shin: [
    [[[180, 0.08], [180, 0.42]], 1, 0.4], [[[112, 0.32], [140, 0.43], [180, 0.45]], 0.8, 0.36], [[[-180, 0.47], [-140, 0.48], [-108, 0.38]], 0.8, 0.36],
    [[[-12, 0.1], [-14, 0.5], [-10, 0.86]], 0.7, -0.22], [[[-24, 0.12], [-28, 0.5], [-24, 0.8]], 0.7, 0.24], [[[62, 0.12], [66, 0.4], [70, 0.7]], 0.8, 0.3]
  ],
  arm: [
    [[[24, 0.1], [52, 0.36], [86, 0.52]], 0.8, 0.42], [[[158, 0.1], [128, 0.34], [94, 0.52]], 0.8, 0.42], [[[86, 0.52], [80, 0.72], [66, 0.92]], 0.7, 0.36], [[[-84, 0.24], [-80, 0.6], [-70, 0.9]], 0.8, 0.36],
    [[[178, 0.3], [176, 0.6]], 0.7, 0.32], [[[176, 0.6], [146, 0.82]], 0.7, 0.3], [[[-184, 0.6], [-150, 0.84]], 0.7, 0.3]
  ],
  fore: [[[[30, 0.03], [44, 0.35], [30, 0.72]], 0.6, 0.26], [[[-36, 0.05], [-30, 0.4], [-14, 0.75]], 0.6, 0.22], [[[118, 0.06], [128, 0.45], [120, 0.8]], 0.6, 0.24], [[[-128, 0.08], [-140, 0.5]], 0.6, 0.2]]
};
// Distance to a curve, and how far along it the nearest point is (0 to 1).
function away([px, py], list, stretch) {
  let [least, along] = [Infinity, 0];
  for (let i = 1; i < list.length; i++) {
    const [ax, ay, bx, by] = [list[i - 1][0] * stretch[0], list[i - 1][1] * stretch[1], list[i][0] * stretch[0], list[i][1] * stretch[1]];
    const [dx, dy] = [bx - ax, by - ay];
    const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy));
    const far = (px - ax - dx * t) ** 2 + (py - ay - dy * t) ** 2;
    if (far < least) [least, along] = [far, (i - 1 + t) / (list.length - 1)];
  }
  return [least, along];
}
// Lines fade out at both ends.
const cut = (point, lines, stretch = [1, 1]) => lines.reduce((sum, [list, size, depth]) => {
  const [far, along] = away(point, list, stretch);
  return far > size * size * 9 ? sum : sum - depth * Math.exp(-far / (size * size)) * ramp(Math.min(along, 1 - along), -0.02, 0.22);
}, 0);
const frames = Object.fromEntries([["thigh", "hip", "knee", [1, 0, 0]], ["shin", "knee", "ankle", [1, 0, 0]], ["arm", "shoulder", "elbow", armFront], ["fore", "elbow", "wrist", null]].map(([name, from, to, front]) => {
  const [a, b] = [joints[`${from}R`], joints[`${to}R`]];
  const line = b.map((value, k) => value - a[k]);
  const axis = unit(line);
  const lead = front ?? unit(a.map((value, k) => joints.shoulderR[k] - value));
  const along = lead.reduce((sum, value, k) => sum + value * axis[k], 0);
  const ahead = unit(lead.map((value, k) => value - axis[k] * along));
  let out = [ahead[1] * axis[2] - ahead[2] * axis[1], ahead[2] * axis[0] - ahead[0] * axis[2], ahead[0] * axis[1] - ahead[1] * axis[0]];
  if (out[2] < 0) out = out.map(value => -value);
  return [name, {a, axis, ahead, out, long: Math.hypot(...line)}];
}));
// The height of the skin at a point of the resting body. `part` holds how much the point belongs to each region.
function height([x, y, side], turn, part) {
  const z = Math.abs(side);
  let sum = 0;
  if (part.trunk > 0.02) sum += part.trunk * (turn > 0 ? ramp(turn, 0.05, 0.4) * cut([z, y], FRONT) : ramp(-turn, 0.05, 0.4) * cut([z, y], BACK));
  for (const name in frames) {
    if (part[name] <= 0.02) continue;
    const {a, axis, ahead, out, long} = frames[name];
    const off = [x - a[0], y - a[1], z - a[2]];
    const on = v => off[0] * v[0] + off[1] * v[1] + off[2] * v[2];
    const [far, fore, wideways] = [on(axis), on(ahead), on(out)];
    const radius = Math.max(2, Math.hypot(fore, wideways));
    const angle = Math.atan2(wideways, fore) * 180 / Math.PI;
    const stretch = [radius * Math.PI / 180, long];
    // A line at the back may be written with an angle beyond 180.
    sum += part[name] * [angle, angle - 360, angle + 360].reduce((total, value) => total + cut([value * stretch[0], far], LIMB[name], stretch), 0);
  }
  return sum;
}
const sides = list => SIDES.flatMap(side => list.map(name => name + side));
const parts = {
  trunk: place.map((_, at) => share(at, ["pelvis", "spine1", "spine2", "spine3", "spine4", "chest", "neck", ...sides(["clavicle", "shoulder"])])),
  thigh: place.map((_, at) => share(at, sides(["thighA", "thighB"]))), shin: place.map((_, at) => share(at, sides(["shinA", "shinB"]))),
  arm: place.map((_, at) => share(at, sides(["shoulder", "armA", "armB"]))), fore: place.map((_, at) => share(at, sides(["foreA", "foreB"])))
};

// The picture: red and green tilt the light, blue darkens the lines.
const PICTURE = 1024;
const picture = new Uint8Array(PICTURE * PICTURE * 3).fill(128);
for (let i = 2; i < picture.length; i += 3) picture[i] = 255;
const corners = [];
for (const face of [...faces.body, ...faces["helper-l-eye"], ...faces["helper-r-eye"]]) {
  corners.push(...[0, 1, 2].map(i => face[i][1]));
  if (face.length > 3) corners.push(...[0, 2, 3].map(i => face[i][1]));
}
const blend = (list, three, mix) => three.reduce((sum, at, k) => sum + list[at] * mix[k], 0);
for (let i = 0; i < index.length; i += 3) {
  const three = [index[i], index[i + 1], index[i + 2]];
  const uv = [0, 1, 2].map(k => [flats[corners[i + k]][0] * PICTURE, (1 - flats[corners[i + k]][1]) * PICTURE]);
  const [e1, e2] = [[uv[1][0] - uv[0][0], uv[1][1] - uv[0][1]], [uv[2][0] - uv[0][0], uv[2][1] - uv[0][1]]];
  const det = e1[0] * e2[1] - e1[1] * e2[0];
  if (Math.abs(det) < 1e-9) continue;
  const [p0, p1, p2] = three.map(at => place[at]);
  const along = [0, 1, 2].map(k => ((p1[k] - p0[k]) * e2[1] - (p2[k] - p0[k]) * e1[1]) / det);
  const down = [0, 1, 2].map(k => ((p2[k] - p0[k]) * e1[0] - (p1[k] - p0[k]) * e2[0]) / det);
  const [tan, bit] = [unit(along), unit(down)];
  const xs = uv.map(([x]) => x);
  const ys = uv.map(([, y]) => y);
  for (let py = Math.floor(Math.min(...ys)) - 1; py <= Math.max(...ys) + 1; py++) {
    for (let px = Math.floor(Math.min(...xs)) - 1; px <= Math.max(...xs) + 1; px++) {
      const [dx, dy] = [px + 0.5 - uv[0][0], py + 0.5 - uv[0][1]];
      const [b, c] = [(dx * e2[1] - dy * e2[0]) / det, (dy * e1[0] - dx * e1[1]) / det];
      const mix = [1 - b - c, b, c];
      // A little beyond the edge, so no seam shows.
      if (Math.min(...mix) < -Math.min(0.6, 1.6 / Math.sqrt(Math.abs(det))) || px < 0 || py < 0 || px >= PICTURE || py >= PICTURE) continue;
      const point = [0, 1, 2].map(k => p0[k] * mix[0] + p1[k] * mix[1] + p2[k] * mix[2]);
      const part = Object.fromEntries(Object.entries(parts).map(([name, list]) => [name, blend(list, three, mix)]));
      const turn = three.reduce((sum, at, k) => sum + way[at][0] * mix[k], 0);
      const here = height(point, turn, part);
      const step = 0.12;
      const slope = axis => (height(point.map((value, k) => value + axis[k] * step), turn, part) - here) / step;
      const [su, sv] = [slope(tan), slope(bit)];
      const size = Math.hypot(su, sv, 1);
      picture.set([128 - su / size * 127, 128 - sv / size * 127, 255 * clamp(1 + here * 0.9)].map(Math.round), (py * PICTURE + px) * 3);
    }
  }
}
const drawn = spawnSync("ffmpeg", ["-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", `${PICTURE}x${PICTURE}`, "-i", "-", "-c:v", "libwebp", "-quality", "88", new URL("../public/body.webp", import.meta.url).pathname], {input: picture});
if (drawn.status !== 0) throw new Error(`ffmpeg: ${drawn.error ?? drawn.stderr}`);

// A point on a seam of the picture is stored once for each side of the seam.
const twins = new Map();
const sources = [];
const covered = at => isFoot[at] > 0.4 && place[at][1] < joints.ankleR[1] + 0.5;
const kept = index.map((at, i) => i).filter(i => { const first = i - i % 3; return !(covered(index[first]) && covered(index[first + 1]) && covered(index[first + 2])); });
const spread = kept.map(i => {
  const at = index[i];
  const key = `${at}/${corners[i]}`;
  if (!twins.has(key)) twins.set(key, sources.push([at, corners[i]]) - 1);
  return twins.get(key);
});

// Trainers: rings of a soft box from heel to toe, instead of the bare feet.
const curve = (list, at) => {
  const next = list.findIndex(([x]) => x >= at);
  if (next <= 0) return list[next === 0 ? 0 : list.length - 1][1];
  const [[x0, y0], [x1, y1]] = [list[next - 1], list[next]];
  return y0 + (y1 - y0) * ramp(at, x0, x1);
};
const bare = place.filter((_, at) => isFoot[at] > 0.5 && place[at][1] < joints.ankleR[1]);
const [heel, tip] = [Math.min(...bare.map(([x]) => x)) - 0.9, Math.max(...bare.map(([x]) => x)) + 1.6];
const middles = Array.from({length: 6}, (_, i) => {
  const x = heel + 3 + (tip - heel - 8) * i / 5;
  const list = bare.filter(spot => spot[2] > 0 && Math.abs(spot[0] - x) < 3).map(spot => spot[2]);
  return [x, (Math.min(...list) + Math.max(...list)) / 2];
});
const [RINGS, AROUND] = [30, 32];
const closed = part => Math.sqrt(Math.max(0, 1 - Math.max(0, part) ** 2.3));
const shoes = [];
const shoeFaces = [];
for (const side of [1, -1]) {
  const first = shoes.length;
  const ring = i => {
    const long = (1 - Math.cos(Math.PI * i / RINGS)) / 2;
    const x = heel + long * (tip - heel);
    const middle = side * curve(middles, x);
    const round = Math.min(1, closed((0.16 - long) / 0.16), closed((long - 0.74) / 0.26));
    return {long, x, middle, round, wide: curve([[0, 3.9], [0.3, 4], [0.68, 5.4], [1, 5.2]], long) * round, tall: curve([[0, 9], [0.1, 11], [0.36, 10.8], [0.58, 7.8], [0.78, 5.8], [0.93, 4.8], [1, 3.6]], long)};
  };
  for (let i = 0; i <= RINGS; i++) {
    const {long, x, middle, round, wide, tall} = ring(i);
    for (let k = 0; k < AROUND; k++) {
      const turn = k / AROUND * Math.PI * 2;
      const [up, out] = [Math.sin(turn), Math.cos(turn)];
      const power = up > 0 ? 2.3 : 7;
      const fit = 1 / (Math.abs(up) ** power + Math.abs(out) ** power) ** (1 / power);
      const base = 1.9;
      const y = up > 0 ? base + up * fit * (tall - base) * (0.4 + 0.6 * round) : base + up * fit * base;
      // The sole is a little wider than the shoe.
      const flare = 1 + 0.07 * (1 - ramp(y, 2.2, 3));
      shoes.push({side, spot: [x, floor - 1 + y, middle + out * fit * wide * flare], bend: ramp(x, joints.ballR[0] - 2.5, joints.ballR[0] + 1.5), light: 0.45 + 0.5 * ramp(y, 0, 3), long, y});
    }
  }
  for (let i = 0; i < RINGS; i++) {
    for (let k = 0; k < AROUND; k++) {
      const [a, b] = [first + i * AROUND + k, first + i * AROUND + (k + 1) % AROUND];
      const [c, d] = [a + AROUND, b + AROUND];
      shoeFaces.push([a, c, b], [b, c, d]);
    }
  }
}
const shoeWay = shoes.map(() => [0, 0, 0]);
for (const face of shoeFaces) {
  const [a, b, c] = face.map(at => shoes[at].spot);
  const [u, v] = [b.map((value, k) => value - a[k]), c.map((value, k) => value - a[k])];
  const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  for (const at of face) cross.forEach((value, k) => { shoeWay[at][k] += value; });
}

const skinCount = new Set(faces.body.flat().map(([point]) => point)).size;
const count = sources.length + shoes.length;
const half = [0, 1, 2].map(axis => Math.max(...[...place, ...shoes.map(({spot}) => spot)].map(spot => Math.abs(spot[axis]))));
const position = new Int16Array(count * 4);
const normal = new Int8Array(count * 4);
const flat = new Uint16Array(count * 2);
const skin = new Uint8Array(count * 4);
const weight = new Uint8Array(count * 4);
const paint = new Uint8Array(count * 12);
sources.forEach(([from, corner], at) => {
  place[from].forEach((value, axis) => { position[at * 4 + axis] = Math.round(value / half[axis] * 32767); });
  placeWay[from].forEach((value, axis) => { normal[at * 4 + axis] = Math.round(value * 127); });
  flat.set([flats[corner][0], 1 - flats[corner][1]].map(value => Math.round(clamp(value) * 65535)), at * 2);
  const list = [...weights[order[from]]].sort((a, b) => b[1] - a[1]).slice(0, 4);
  if (!list.length) list.push([boneOf("head"), 1]);
  const sum = list.reduce((total, [, value]) => total + value, 0);
  let left = 255;
  list.forEach(([bone, value], slot) => {
    const piece = slot === list.length - 1 ? left : Math.round(value / sum * 255);
    left -= piece;
    skin[at * 4 + slot] = bone;
    weight[at * 4 + slot] = Math.max(0, piece);
  });
  masks.forEach((mask, slot) => { paint[at * 12 + slot] = Math.round(clamp(mask[from]) * 255); });
  paint[at * 12 + 10] = Math.round(light[from] * 255);
  paint[at * 12 + 11] = from >= skinCount ? 255 : 0;
});
shoes.forEach(({side, spot, bend, light: lit}, i) => {
  const at = sources.length + i;
  spot.forEach((value, axis) => { position[at * 4 + axis] = Math.round(value / half[axis] * 32767); });
  const size = Math.hypot(...shoeWay[i]) || 1;
  shoeWay[i].forEach((value, axis) => { normal[at * 4 + axis] = Math.round(value / size * 127); });
  const key = side > 0 ? "R" : "L";
  skin.set([boneOf(`foot${key}`), boneOf(`toe${key}`)], at * 4);
  weight.set([255 - Math.round(bend * 255), Math.round(bend * 255)], at * 4);
  paint[at * 12 + 10] = Math.round(lit * 255);
  // 128 in the last slot means shoe, 255 eye.
  paint[at * 12 + 11] = 128;
});
const all = [...spread, ...shoeFaces.flat().map(at => at + sources.length)];
const round = value => Array.isArray(value) ? value.map(round) : Math.round(value * 100) / 100;
const info = {count, triangles: all.length / 3, half: round(half), floor: round(floor - 1), bones, muscles: names, joints: Object.fromEntries(Object.entries(joints).map(([key, value]) => [key, round(value)]))};
let json = JSON.stringify(info);
json += " ".repeat((4 - (json.length + 4) % 4) % 4);
const file = Buffer.concat([Buffer.from(new Uint32Array([json.length]).buffer), Buffer.from(json), ...[position, normal, flat, skin, weight, paint, new Uint16Array(all)].map(list => Buffer.from(list.buffer))]);
writeFileSync(new URL("../public/body.bin", import.meta.url), file);
console.log(count, "points,", all.length / 3, "triangles,", bones.length, "bones,", Math.round(file.length / 1024), "KB");
