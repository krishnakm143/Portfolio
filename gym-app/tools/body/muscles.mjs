// Which muscle a point of the skin belongs to, which way its fibres run, and the fine lines between muscles.
import {clamp, cross, minus, plus, ramp, shape, share, SIDES, size, smooth, times, unit} from "./mesh.mjs";

const both = name => [`armslegs/l-${name}`, `armslegs/r-${name}`];
const sides = list => SIDES.flatMap(side => list.map(name => name + side));
const TRUNK = ["pelvis", "spine1", "spine2", "spine3", "spine4", "chest", "neck", ...sides(["clavicle", "shoulder"])];
// The trunk of the first figure. Lines and clothes are written in its measures and fitted to every other body.
const MODEL = {hip: 11.1, shoulder: 55.8, wide: 20.7};

export function studyMuscles({order, place, near, way, joints}) {
  const at = name => place.map((_, i) => share(order[i], name));
  const [hip, shoulder, elbow] = [joints.hipR, joints.shoulderR, joints.elbowR];
  // A point of the trunk in the measures of the first figure: distance from the middle, height.
  const trunkOf = ([, y, z]) => [Math.abs(z) * MODEL.wide / shoulder[2], MODEL.hip + (y - hip[1]) * (MODEL.shoulder - MODEL.hip) / (shoulder[1] - hip[1])];

  const armFront = unit(minus(joints.wristR, elbow));
  // A limb as an axis with a front and an outside.
  const limb = (from, to, front) => {
    const line = minus(joints[`${to}R`], joints[`${from}R`]);
    const axis = unit(line);
    const lead = front ?? unit(minus(shoulder, joints[`${from}R`]));
    const ahead = unit(plus(lead, axis, -times(lead, axis)));
    let out = cross(ahead, axis);
    if (out[2] < 0) out = out.map(value => -value);
    return {a: joints[`${from}R`], axis, ahead, out, long: size(line)};
  };
  const limbs = {thigh: limb("hip", "knee", [1, 0, 0]), shin: limb("knee", "ankle", [1, 0, 0]), arm: limb("shoulder", "elbow", armFront), fore: limb("elbow", "wrist", null)};
  // Where a point is on a limb: angle around it (0 front, 90 outside, 180 back), share of its length, distance from its middle.
  const onLimb = (name, [x, y, z]) => {
    const {a, axis, ahead, out, long} = limbs[name];
    const off = minus([x, y, Math.abs(z)], a);
    const [fore, side] = [times(off, ahead), times(off, out)];
    return {angle: Math.atan2(side, fore) * 180 / Math.PI, far: times(off, axis) / long, radius: Math.hypot(fore, side), cos: fore / (Math.hypot(fore, side) || 1)};
  };

  const grows = names => {
    const sizes = new Map();
    for (const name of names) for (const [point, move] of shape(name)) sizes.set(point, Math.max(sizes.get(point) ?? 0, size(move)));
    const list = order.map(point => sizes.get(point) ?? 0);
    const most = [...list].sort((a, b) => b - a)[Math.floor(list.filter(Boolean).length * 0.06)];
    return list.map(value => clamp(value / most));
  };
  const [arm, thigh] = [place.map(spot => onLimb("arm", spot)), place.map(spot => onLimb("thigh", spot))];
  const [isArm, isThigh, isTorso] = [at(sides(["armA", "armB"])), at(sides(["thighA", "thighB", "shinA"])), at(TRUNK)];
  const [dorsi, glute, lowerLeg] = [grows(["torso/torso-muscle-dorsi-incr"]), grows(["buttocks/buttocks-volume-incr"]), grows(both("lowerleg-muscle-incr"))];
  const high = place.map(spot => trunkOf(spot)[1]);
  const wide = place.map(spot => trunkOf(spot)[0]);
  // The shoulder muscle comes down to a point on the outside of the arm, so the arm muscles start lower there.
  const outward = place.map(([x, y, z], i) => {
    const {axis} = limbs.arm;
    const lead = unit(plus([0, 0.5, 1], axis, -times([0, 0.5, 1], axis)));
    const off = minus([x, y, Math.abs(z)], shoulder);
    const flat = plus(off, axis, -times(off, axis));
    return times(flat, lead) / (size(flat) || 1);
  });
  const armStart = i => 0.12 + 0.36 * ramp(outward[i], 0.1, 1);
  const raw = {
    chest: grows(["torso/torso-muscle-pectoral-incr"]),
    back: place.map((_, i) => Math.max(dorsi[i] * ramp(-way[i][0], -0.35, 0.1), isTorso[i] * ramp(-way[i][0], 0.05, 0.45) * ramp(high[i], 19, 29) * (1 - ramp(high[i], 63.8, 68.8)))),
    shoulders: grows(both("upperarm-shoulder-muscle-incr")),
    biceps: place.map((_, i) => isArm[i] * ramp(arm[i].cos, 0, 0.3) * ramp(arm[i].far - armStart(i), 0, 0.14) * (1 - ramp(arm[i].far, 0.93, 1.05))),
    triceps: place.map((_, i) => isArm[i] * ramp(-arm[i].cos, -0.05, 0.25) * ramp(arm[i].far - armStart(i), 0, 0.14) * (1 - ramp(arm[i].far, 0.88, 1))),
    abs: place.map((_, i) => isTorso[i] * ramp(way[i][0], 0.3, 0.6) * ramp(high[i], 10, 15) * (1 - ramp(high[i], 34.8, 39.8)) * (1 - ramp(wide[i], 8, 11))),
    quads: place.map((_, i) => isThigh[i] * ramp(thigh[i].cos, -0.1, 0.25) * ramp(thigh[i].far, 0.12, 0.3) * (1 - ramp(thigh[i].far, 0.9, 1))),
    hams: place.map((_, i) => isThigh[i] * ramp(-thigh[i].cos, 0.15, 0.45) * ramp(thigh[i].far, 0.25, 0.4) * (1 - ramp(thigh[i].far, 0.92, 1.02))),
    glutes: glute.map((value, i) => value * ramp(-way[i][0], -0.25, 0.15)),
    calves: lowerLeg.map((value, i) => value * ramp(-way[i][0], -0.3, 0.2))
  };
  const names = Object.keys(raw);
  const masks = names.map(name => smooth(raw[name], near, 2));

  // Fibres: centimetres across them, and how far along the muscle a point is, from one tendon (0) to the other (1).
  const fan = ([ax, ay], [y, z], reach, spread) => [Math.atan2(y - ay, ax - z) * spread, Math.hypot(y - ay, ax - z) / reach];
  const round = (name, spot, slant, from, to) => {
    const {angle, far} = onLimb(name, spot);
    const middle = {thigh: 7.5, shin: 5.4, arm: 4.8, fore: 4}[name];
    return [angle * Math.PI / 180 * middle + slant(angle) * (far - from) * limbs[name].long, (far - from) / (to - from)];
  };
  const turned = angle => angle < 0 ? angle + 360 : angle;
  const RUNS = {
    chest: ([, y, z], i) => fan([shoulder[2] + 2.4, shoulder[1] - 5.5], [y, Math.abs(z)], shoulder[2] + 1, 13),
    back: ([, y, z], i) => high[i] > 50 ? fan([shoulder[2] + 1, shoulder[1] + 2], [y, Math.abs(z)], shoulder[2], 13)
      : wide[i] < 5 ? [Math.abs(z), clamp((high[i] - 20) / 38)] : fan([shoulder[2] - 1, shoulder[1] - 7], [y, Math.abs(z)], 34, 26),
    shoulders: spot => round("arm", spot, () => 0, -0.12, 0.5),
    biceps: spot => round("arm", spot, () => 0, 0.12, 1),
    triceps: spot => {
      const {angle, far} = onLimb("arm", spot);
      const off = turned(angle) - 180;
      return [off * Math.PI / 180 * 4.8 + Math.sign(off) * (far - 0.3) * limbs.arm.long * 0.22, (far - 0.12) / 0.86];
    },
    abs: ([, , z], i) => [Math.abs(z), clamp((high[i] - 9) / 30)],
    quads: spot => round("thigh", spot, angle => Math.abs(angle) < 24 ? Math.sign(angle) * 0.3 : -Math.sign(angle) * 0.22, 0.08, 1),
    hams: spot => { const {angle, far} = onLimb("thigh", spot); return [(turned(angle) - 180) * Math.PI / 180 * 7.5, (far - 0.18) / 0.84]; },
    glutes: ([, y, z]) => [(y - hip[1]) * 0.8 + Math.abs(z) * 0.62, clamp((Math.abs(z) * 0.8 - (y - hip[1]) * 0.6 + 6) / 22)],
    calves: spot => { const {angle, far} = onLimb("shin", spot); const off = turned(angle) - 180; return [off * Math.PI / 180 * 5.4 + Math.sign(off) * far * limbs.shin.long * 0.4, far / 0.62]; }
  };
  const fibres = place.map((spot, i) => {
    let best = 0;
    masks.forEach((mask, slot) => { if (mask[i] > masks[best][i]) best = slot; });
    return masks[best][i] < 0.02 ? [spot[2], 0.5] : RUNS[names[best]](spot, i);
  });

  const parts = {trunk: at(TRUNK), thigh: at(sides(["thighA", "thighB"])), shin: at(sides(["shinA", "shinB"])), arm: at(sides(["shoulder", "armA", "armB"])), fore: at(sides(["foreA", "foreB"]))};
  return {names, masks, fibres, parts, trunkOf, onLimb, limbs};
}

// Fine lines between muscles, drawn as curves: [points, width, depth] in centimetres.
// On the trunk a point is [distance from the middle, height]. On a limb it is [angle around it, share of its length].
const FRONT = [
  [[[0, 57], [0, 42]], 0.9, 0.35], [[[0, 41], [0, 25.5]], 0.8, 0.4], [[[0, 22], [0, 14]], 0.7, 0.15],
  [[[0.6, 36.6], [3.5, 37], [6.6, 38]], 0.75, 0.27], [[[0.6, 31.2], [3.5, 31.2], [7, 32]], 0.75, 0.27], [[[0.6, 25.8], [3.5, 25.8], [7, 26.4]], 0.75, 0.22],
  [[[6.4, 39], [7.6, 34], [7.8, 28], [6.8, 21], [4, 13.5]], 0.9, 0.36],
  [[[1.2, 42.6], [5, 40.3], [9.5, 40.4], [14.5, 43.4], [18.5, 48]], 0.9, 0.42],
  [[[7, 60.4], [14, 58.8], [19.4, 54.5], [21.4, 50.5]], 0.9, 0.34], [[[2.4, 59.2], [9, 60.8], [16, 62]], 0.7, -0.2],
  [[[13.4, 44], [16.6, 41]], 0.9, 0.15], [[[12.6, 40.4], [15.6, 37.4]], 0.9, 0.15], [[[11.8, 36.8], [14.2, 34]], 0.9, 0.12],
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
export function away([px, py], list, stretch = [1, 1]) {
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
const cut = (point, lines, stretch) => lines.reduce((sum, [list, wide, depth]) => {
  const [far, along] = away(point, list, stretch);
  return far > wide * wide * 9 ? sum : sum - depth * Math.exp(-far / (wide * wide)) * ramp(Math.min(along, 1 - along), -0.02, 0.22);
}, 0);

// The height of the skin at a point of the resting body. `part` holds how much the point belongs to each region.
export function heightOf({trunkOf, onLimb, limbs}, depth) {
  return (spot, turn, part) => {
    let sum = 0;
    if (part.trunk > 0.02) sum += part.trunk * (turn > 0 ? ramp(turn, 0.05, 0.4) * cut(trunkOf(spot), FRONT) : ramp(-turn, 0.05, 0.4) * cut(trunkOf(spot), BACK));
    for (const name in limbs) {
      if (part[name] <= 0.02) continue;
      const {angle, far, radius} = onLimb(name, spot);
      const stretch = [Math.max(2, radius) * Math.PI / 180, limbs[name].long];
      // A line at the back may be written with an angle beyond 180.
      sum += part[name] * [angle, angle - 360, angle + 360].reduce((total, value) => total + cut([value * stretch[0], far * stretch[1]], LIMB[name], stretch), 0);
    }
    return sum * depth;
  };
}
