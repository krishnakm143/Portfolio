// Looks at every exercise as a trainer would, with the real 3D body: node tools/check-moves.mjs [ids]
// Prints what is wrong in the right form. The common mistakes are only checked for the floor.
import {readFileSync} from "node:fs";
import {Vector3} from "three";
import {add, dot, length, solve, sub, unit} from "../src/motion/body.js";
import {smooth} from "../src/motion/clock.js";
import {poseAt, posesOf} from "../src/motion/frame.js";
import {MOVES} from "../src/motion/moves.js";
import {makeRig} from "../src/motion/rig.js";

const file = readFileSync(new URL("../public/body.bin", import.meta.url));
const buffer = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
const size = new Uint32Array(buffer, 0, 1)[0];
const info = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size)));
let at = 4 + size;
const take = (Type, count) => { const list = new Type(buffer, at, count); at += list.byteLength; return list; };
const position = take(Int16Array, info.count * 4);
take(Int8Array, info.count * 4); take(Uint16Array, info.count * 2);
const skin = take(Uint8Array, info.count * 4);
const weight = take(Uint8Array, info.count * 4);
const rig = makeRig(info);
const RISE = 13;
const spot = new Vector3(), sum = new Vector3();

// Every third point of the skin, where the pose takes it, with the bone that moves it most.
function skinAt(joints, holds) {
  const matrices = rig(joints, holds);
  const list = info.bones.map(name => matrices[name]);
  const points = [];
  for (let i = 0; i < info.count; i += 3) {
    sum.set(0, 0, 0);
    let most = 0, main = 0;
    for (let k = 0; k < 4; k++) {
      const share = weight[i * 4 + k] / 255;
      if (!share) continue;
      if (share > most) [most, main] = [share, skin[i * 4 + k]];
      spot.set(...[0, 1, 2].map(axis => position[i * 4 + axis] / 32767 * info.half[axis])).applyMatrix4(list[skin[i * 4 + k]]);
      sum.addScaledVector(spot, share);
    }
    points.push([sum.x, sum.y, sum.z, info.bones[main]]);
  }
  return points;
}

const near = (point, from, to) => {
  const line = sub(to, from);
  const t = Math.max(0, Math.min(1, dot(sub(point, from), line) / dot(line, line)));
  return length(sub(point, add(from, line, t)));
};
const angle = (a, b, c) => Math.acos(Math.max(-1, Math.min(1, dot(unit(sub(a, b)), unit(sub(c, b)))))) * 180 / Math.PI;
const inside = ([x, y, z], {outline: o, z: [z0, z1]}) => {
  if (z < z0 || z > z1) return 0;
  const [ax, bx] = [sub([...o[1], 0], [...o[0], 0]), sub([...o[3], 0], [...o[0], 0])];
  const p = [x - o[0][0], y - o[0][1], 0];
  const [u, v] = [dot(p, unit(ax)), dot(p, unit(bx))];
  return Math.max(0, Math.min(u, length(ax) - u, v, length(bx) - v));
};
const HAND = /^(hand|finger|fore)/;
// Share of the body's weight, from the pelvis up.
const MASS = [["pelvis", 14], ["waist", 14], ["chest", 20], ["skull", 8], ...["R", "L"].flatMap(s => [["hip" + s, 5], ["knee" + s, 7], ["ankle" + s, 4], ["elbow" + s, 3], ["hand" + s, 2]])];

function look(id) {
  const move = MOVES[id];
  const found = new Map();
  const say = (name, value, t) => { if (!found.has(name) || Math.abs(found.get(name)[0]) < Math.abs(value)) found.set(name, [value, t]); };
  for (const share of [0, 1]) {
    const poses = posesOf(move, share);
    let before;
    const speeds = {};
    const [first, last] = [0, 1].map(t => solve(poseAt(poses, t)));
    for (let i = 0; i <= RISE - 1; i++) {
      const t = smooth(i / (RISE - 1));
      const joints = solve(poseAt(poses, t));
      const props = move.props?.(joints, t) ?? [];
      const points = skinAt(joints, move.holds ?? ["open side", "open side"]);
      const tag = share ? "mistake: " : "";
      const lowest = points.reduce((a, b) => b[1] < a[1] ? b : a);
      const low = lowest[1];
      if (low < -2.5) say(`${tag}${lowest[3]} below the floor`, low, t);
      if (share) continue;
      // A foot or hand that ends where it began stays there the whole time.
      for (const name of ["ankleR", "ankleL", "handR", "handL"]) if (length(sub(first[name], last[name])) < 0.5) {
        const slid = length(sub(joints[name], first[name]));
        if (slid > 1.5) say(`${name} slides`, slid, t);
      }
      const planted = Math.min(...points.filter(p => /^(foot|toe)/.test(p[3])).map(p => p[1]));
      if (low > 1.8 && !/pull-up|hanging/.test(id) && !props.some(p => p.outline && Math.abs(Math.max(...p.outline.map(o => o[1])) - low) < 60)) say("floats", low, t);
      if (joints.ankleR[1] < 14 && joints.pelvis[1] > 20 && planted > 2) say("feet off the floor", planted, t);
      if (joints.miss > 0.3) say("limb too short", joints.miss, t);
      for (const s of ["R", "L"]) {
        const [knee, elbow] = [angle(joints["hip" + s], joints["knee" + s], joints["ankle" + s]), angle(joints["shoulder" + s], joints["elbow" + s], joints["hand" + s])];
        if (knee < 34) say("knee folded " + s, knee, t);
        if (elbow < 28) say("elbow folded " + s, elbow, t);
        // Forearm and hand through the thigh, the chest or the head.
        for (const [name, from, to, r] of [["thigh", "hip" + s, "knee" + s, 8.4], ["body", "pelvis", "chest", 12], ["head", "chest", "skull", 6]]) {
          const mid = add(joints["elbow" + s], sub(joints["hand" + s], joints["elbow" + s]), 0.75);
          const gap = Math.min(near(mid, joints[from], joints[to]), near(joints["hand" + s], joints[from], joints[to])) - r;
          if (gap < -2 && !props.some(p => p.tone === "pad")) say(`${s} hand in ${name}`, gap, t);
        }
      }
      // Equipment through the skin, but not where a hand holds it or a pad gives way.
      for (const [n, p] of props.entries()) {
        let deep = 0, who = "";
        for (const point of points) {
          if (HAND.test(point[3])) continue;
          let d = 0;
          if (p.pack) {
            const [ahead, high] = [dot(sub(point, p.pack), p.front), dot(sub(point, p.pack), p.up)];
            d = Math.min(p.deep / 2 - Math.abs(ahead), p.tall / 2 - Math.abs(high), p.wide / 2 - Math.abs(point[2]));
          } else if (p.from) d = p.tone === "cloth" ? 0 : p.r - near(point, p.from, p.to);
          else if (p.disc) d = Math.min(p.r - Math.hypot(point[0] - p.disc[0], point[1] - p.disc[1]), p.width / 2 - Math.abs(point[2] - p.disc[2]));
          else d = inside(point, p) - (p.tone === "mat" ? 9 : 0);
          if (d > deep) [deep, who] = [d, point[3]];
        }
        // A bar is too thin to find a point of the skin in it, so its middle has to stay out of the body.
        if (p.from && p.r < 2.2 && Math.abs(p.from[2] - p.to[2]) > 30 && p.tone === "metal") {
          const bar = [p.from[0], p.from[1], 0];
          const flat = name => [joints[name][0], joints[name][1], 0];
          for (const [name, from, to, r] of [["head", flat("skull"), add(flat("skull"), unit(sub(flat("skull"), flat("chest"))), 4), 10.5], ["shin", flat("ankleR"), flat("kneeR"), 5.2], ["thigh", flat("kneeR"), flat("hipR"), 7.4], ["body", flat("waist"), flat("chest"), 8.5]]) {
            const gap = near(bar, from, to) - r;
            if (gap < -0.8) say(`bar in ${name}`, gap, t);
          }
        }
        const soft = p.tone === "pad" ? 4 : p.tone === "bag" ? 5 : 1.6;
        if (deep > soft) say(`${p.tone}#${n} in ${who}`, deep, t);
      }
      // Free standing: the weight has to stay over the feet.
      if (joints.ankleR[1] < 14 && joints.ankleL[1] < 24 && joints.pelvis[1] > 35 && Math.min(joints.handR[1], joints.handL[1]) > 12 && !props.some(p => p.tone === "cloth" || p.outline && p.tone !== "bag")) {
        const bar = props.filter(p => p.disc || p.tone === "iron" || p.tone === "bag").map(p => p.disc ?? p.pack ?? p.from ?? p.outline[0]);
        const load = bar.length ? (props.some(p => p.disc) ? 45 : 14) / bar.length : 0;
        let [mx, m] = [0, 0];
        for (const [name, kg] of MASS) [mx, m] = [mx + joints[name][0] * kg, m + kg];
        for (const b of bar) [mx, m] = [mx + b[0] * load, m + load];
        const center = mx / m;
        const [back, front] = [Math.min(joints.ankleR[0], joints.ankleL[0]) - 5, Math.max(joints.ankleR[0], joints.ankleL[0]) + 17];
        if (center < back + 1 || center > front - 1) say(`falls ${center < back + 1 ? "back" : "forward"}`, center < back + 1 ? center - back : center - front, t);
      }
      if (before) for (const name of ["elbowR", "elbowL", "kneeR", "kneeL", "handR", "pelvis"]) (speeds[name] ??= []).push(length(sub(joints[name], before[name])));
      before = joints;
    }
    if (!share) for (const [name, list] of Object.entries(speeds)) {
      const jump = Math.max(...list.slice(1).map((v, i) => Math.abs(v - list[i])));
      // Smooth from start to stop changes speed by a twentieth of the way per step.
      if (jump > 1 + 0.075 * list.reduce((all, v) => all + v, 0)) say(`${name} jerks`, jump, 0);
    }
  }
  return found;
}

const ids = process.argv[2]?.split(",") ?? Object.keys(MOVES);
let bad = 0;
for (const id of ids) {
  const found = look(id);
  if (found.size) bad += 1;
  if (found.size) console.log(id.padEnd(30), [...found].map(([name, [value, t]]) => `${name} ${value.toFixed(1)} @${t.toFixed(2)}`).join(" | "));
}
console.log(`${ids.length - bad} of ${ids.length} fine`);
