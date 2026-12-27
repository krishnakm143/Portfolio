// A small 3D figure. x points forward, y up, z to the person's right. Lengths are about centimetres.
export const SIZE = {thigh: 42, shin: 41, spine: 48, neck: 20, upperArm: 27, forearm: 30, shoulder: 19, hip: 10, foot: 16};
// Both people are equally tall and hold the same things, only the shoulders differ.
export const SIZES = {man: SIZE, woman: {...SIZE, shoulder: 16.6}};

const RAD = Math.PI / 180;
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a, b) => add(a, b, -1);
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const length = a => Math.hypot(...a);
export const unit = a => {
  const size = length(a) || 1;
  return [a[0] / size, a[1] / size, a[2] / size];
};
const mirror = ([x, y, z]) => [x, y, -z];

// The part of a vector that stands at a right angle to an axis.
export const across = (vector, axis) => unit(add(vector, axis, -dot(vector, axis)));

// Two bones from a root to a target. The pole says which way the middle joint points.
export function reach(root, target, first, second, pole) {
  const line = sub(target, root);
  const axis = unit(line);
  const far = Math.min(Math.max(length(line), Math.abs(first - second) + 0.5), first + second - 0.05);
  const along = (first * first - second * second + far * far) / (2 * far);
  const out = Math.sqrt(Math.max(0, first * first - along * along));
  return {middle: add(add(root, axis, along), across(pole, axis), out), end: add(root, axis, far)};
}

// Direction of a limb from two angles: swing 0 hangs down and 90 points forward, out opens it sideways.
function aim(swing, out, side) {
  const [s, o] = [swing * RAD, out * RAD];
  return [Math.sin(s) * Math.cos(o), -Math.cos(s) * Math.cos(o), Math.sin(o) * side];
}

function arm(pose, side, shoulder, place, size) {
  const left = side < 0;
  const angles = (left && pose.armL) || pose.arm;
  const pole = left ? pose.elbowL ?? mirror(pose.elbow ?? [-1, -0.3, 0.3]) : pose.elbow ?? [-1, -0.3, 0.3];
  if (angles && !(left && pose.handL)) {
    // From narrower shoulders the arms open a little more, so the hands get to the same place.
    const wider = (SIZE.shoulder - size.shoulder) / (SIZE.upperArm + SIZE.forearm) / RAD * Math.cos(angles[1] * RAD) ** 2;
    const [upper, fore] = [aim(angles[0], angles[1] + wider, side), aim(angles[2], angles[3] + wider, side)];
    const elbow = add(shoulder, upper, SIZE.upperArm);
    return {elbow, hand: add(elbow, fore, SIZE.forearm), pole: elbowWay(upper, fore, pole)};
  }
  if (pose.hang) {
    // A straight arm that holds something at this distance ahead, this far out.
    const [x, z] = [pose.hang[0], pose.hang[1] * side];
    const long = SIZE.upperArm + SIZE.forearm - 0.2;
    const hand = [x, shoulder[1] - Math.sqrt(Math.max(0, long ** 2 - (x - shoulder[0]) ** 2 - (z - shoulder[2]) ** 2)), z];
    const {middle, end} = reach(shoulder, hand, SIZE.upperArm, SIZE.forearm, pole);
    return {elbow: middle, hand: end, pole};
  }
  const target = pose.grip ? place(pose.grip, side) : left ? pose.handL ?? mirror(pose.hand) : pose.hand;
  const {middle, end} = reach(shoulder, target, SIZE.upperArm, SIZE.forearm, pole);
  return {elbow: middle, hand: end, pole, miss: length(sub(target, end))};
}

// The elbow points away from where the forearm folds to.
function elbowWay(upper, fore, pole) {
  const fold = sub(fore, upper);
  return length(fold) > 0.15 ? unit([-fold[0], -fold[1], -fold[2]]) : pole;
}

function leg(pose, side, hip) {
  const left = side < 0;
  const angles = (left && pose.legL) || pose.leg;
  const pole = left ? pose.kneeL ?? mirror(pose.knee ?? [1, 0.1, 0.2]) : pose.knee ?? [1, 0.1, 0.2];
  if (angles && !(left && pose.footL)) {
    const upper = aim(angles[0], angles[1], side);
    const knee = add(hip, upper, SIZE.thigh);
    const toe = (left ? pose.toeL : undefined) ?? pose.toe ?? angles[2];
    return {knee, ankle: add(knee, aim(angles[2], angles[3], side), SIZE.shin), toe, front: across(aim(angles[0] + 90, 0, side), upper)};
  }
  const target = left ? pose.footL ?? mirror(pose.foot) : pose.foot;
  const {middle, end} = reach(hip, target, SIZE.thigh, SIZE.shin, pole);
  return {knee: middle, ankle: end, toe: (left ? pose.toeL : undefined) ?? pose.toe ?? 0, front: across(pole, unit(sub(end, hip))), miss: length(sub(target, end))};
}

// Every joint of a pose. `lean` 0 stands, 90 lies face down, -90 lies on the back. `bend` rounds the spine, `tilt` lays the body on its side.
export function solve(pose, size = SIZE) {
  const {lean = 0, bend = 0, tilt = 0, head = 0} = pose;
  const [cos, sin] = [Math.cos(tilt * RAD), Math.sin(tilt * RAD)];
  const turn = ([x, y, z]) => [x, y * cos - z * sin, y * sin + z * cos];
  const up = degrees => turn([Math.sin(degrees * RAD), Math.cos(degrees * RAD), 0]);
  const front = degrees => turn([Math.cos(degrees * RAD), -Math.sin(degrees * RAD), 0]);
  const right = turn([0, 0, 1]);
  const pelvis = [pose.hip[0], pose.hip[1], pose.hip[2] ?? 0];
  const [low, high] = [lean - bend / 2, lean + bend / 2];
  const waist = add(pelvis, up(low), SIZE.spine / 2);
  const chest = add(waist, up(high), SIZE.spine / 2);
  const skull = add(chest, up(high + head), SIZE.neck);
  const place = ([ahead, above, wide], side) => add(add(add(chest, front(high), ahead), up(high), above), right, wide * side);
  const joints = {pelvis, waist, chest, skull, right, frontLow: front(low), front: front(high), up: up(high), nose: front(high + head), crown: up(high + head), miss: 0};
  for (const [key, side] of [["R", 1], ["L", -1]]) {
    const shoulder = add(chest, right, size.shoulder * side);
    const hip = add(pelvis, right, size.hip * side);
    const {elbow, hand, pole, miss = 0} = arm(pose, side, shoulder, place, size);
    const {knee, ankle, toe, front: shinFront, miss: short = 0} = leg(pose, side, hip);
    const turnOut = (pose.toeOut ?? 10) * RAD * side;
    const flat = Math.cos(toe * RAD);
    const soleWay = tilt ? unit(sub(ankle, knee)) : [Math.sin(toe * RAD), -Math.cos(toe * RAD), 0];
    const toeWay = tilt ? [1, 0, 0] : [flat * Math.cos(turnOut), Math.sin(toe * RAD), flat * Math.sin(turnOut)];
    Object.assign(joints, {
      [`shoulder${key}`]: shoulder, [`elbow${key}`]: elbow, [`hand${key}`]: hand, [`elbowWay${key}`]: pole,
      [`hip${key}`]: hip, [`knee${key}`]: knee, [`ankle${key}`]: ankle, [`thighFront${key}`]: shinFront, [`toeWay${key}`]: toeWay, [`soleWay${key}`]: soleWay
    });
    joints.miss = Math.max(joints.miss, miss, short);
  }
  joints.hands = mix(joints.handR, joints.handL, 0.5);
  return joints;
}

const PLAIN = {lean: 0, bend: 0, tilt: 0, head: 0, toe: 0, toeL: 0, toeOut: 10};

// Between two poses. An angle that only one pose has starts from the plain one, a limb stays where it is.
// `via` names what the pose looks like halfway where a straight line would go through a face or a knee. The way there is one smooth curve.
export function between(from, to, t, via) {
  const pose = {};
  const bow = 4 * t * (1 - t);
  for (const key of new Set([...Object.keys(from), ...Object.keys(to)])) {
    const [a, b] = [from[key] ?? PLAIN[key] ?? to[key], to[key] ?? PLAIN[key] ?? from[key]];
    const half = via?.[key];
    const at = (start, end, middle) => start + (end - start) * t + (middle === undefined ? 0 : (middle - (start + end) / 2) * bow);
    pose[key] = Array.isArray(a) ? a.map((value, index) => at(value, b[index] ?? value, half?.[index])) : at(a, b, half);
  }
  return pose;
}
