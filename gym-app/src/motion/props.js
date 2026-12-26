import {add, across, mix, sub, unit} from "./body.js";

const HANDS = ["handR", "handL"];

export const rod = (from, to, r, tone = "metal") => ({from, to, r, tone});
export const box = (x0, x1, y0, y1, width, tone = "pad") => ({outline: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z: [-width, width], tone});

// A thick board between two points of the side view.
export function board([x0, y0], [x1, y1], thick, width, tone = "pad") {
  const size = Math.hypot(x1 - x0, y1 - y0) || 1;
  const [nx, ny] = [-(y1 - y0) / size * thick / 2, (x1 - x0) / size * thick / 2];
  return {outline: [[x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny]], z: [-width, width], tone};
}

export function barbell([x, y], big = 20) {
  const plates = [1, -1].flatMap(side => [
    {disc: [x, y, side * 60], r: big, width: 4, tone: "bag"},
    {disc: [x, y, side * 65], r: big * 0.72, width: 3.4, tone: "mat"}
  ]);
  return [rod([x, y, -74], [x, y, 74], 1.5), ...plates];
}

function bell(center, axis, long = 7) {
  const end = side => add(center, axis, side * long);
  return [
    rod(add(center, axis, -long), add(center, axis, long), 1.5, "metal"),
    ...[1, -1].map(side => rod(end(side), add(center, axis, side * (long + 4)), 5, "iron"))
  ];
}

// "in" is the hammer grip, where the dumbbell stands across the forearm.
export function dumbbells(joints, grip = "z", hands = HANDS) {
  return hands.flatMap(hand => {
    const fore = unit(sub(joints[hand], joints[hand.replace("hand", "elbow")]));
    const axis = grip === "in" ? across([-fore[1], fore[0], 0], fore) : grip === "x" ? [1, 0, 0] : [0, 0, 1];
    return bell(joints[hand], axis, 6);
  });
}

export const oneBell = (joints, axis, down = 0) => bell(add(joints.hands, [0, -down, 0]), axis, 8);

export const bottles = joints => HANDS.flatMap(hand => {
  const at = joints[hand];
  return [rod(add(at, [-8, 0, 0]), add(at, [8, 0, 0]), 4, "water"), rod(add(at, [11, 0, 0]), add(at, [13, 0, 0]), 1.8, "mat")];
});

// A school bag standing along `up`, its front pocket towards `front`.
export const pack = (center, up, front, tall = 30, deep = 17) => [{pack: center, up, front, tall, deep, wide: 26, tone: "bag", from: add(center, up, -tall / 2 + 8), to: add(center, up, tall / 2 - 8), r: 13}];
export const bag = (center, tall, deep) => pack([center[0], center[1], center[2] ?? 0], [0, 1, 0], [1, 0, 0], tall, deep);

const legs = (xs, top, width) => xs.flatMap(x => [-width + 3, width - 3].map(z => rod([x, 1, z], [x, top, z], 1.8, "metal")));
export const bench = (x0, x1, top, width = 13) => [box(x0, x1, top - 6, top, width), ...legs([x0 + 8, x1 - 8], top - 6, width)];
export const seatBox = (x0, x1, top, width = 17) => [box(x0, x1, top - 5, top, width, "wood"), ...legs([x0 + 4, x1 - 4], top - 5, width)];
export const mat = (x0, x1, width = 30) => [box(x0, x1, -1.5, 0, width, "mat")];
export const wall = (x, thick = 7, top = 172) => [box(Math.min(x, x + thick), Math.max(x, x + thick), 0, top, 46, "wall")];
export const step = (x0, x1, top) => [box(x0, x1, 0, top, 24, "wood")];

// Seat and back rest that follow the body.
export function machineSeat(joints, seatTop, back = true) {
  const [x, , ] = joints.pelvis;
  const low = add(joints.pelvis, joints.frontLow, -12);
  const high = add(joints.chest, joints.front, -12);
  return [
    box(x - 12, x + 26, seatTop - 6, seatTop, 15),
    rod([x + 2, 0, 0], [x + 2, seatTop - 6, 0], 3),
    ...(back ? [board(mix(low, high, 0.05), mix(low, high, 1.12), 6, 14)] : [])
  ];
}

// A weight stack between two posts, with a cable to the hands.
export function cable(joints, [x, y], top = 205, to = joints.hands) {
  const plates = Array.from({length: 9}, (_, i) => box(x + 4, x + 14, 8 + i * 6.4, 13.4 + i * 6.4, 11, "iron"));
  return [
    box(x - 4, x + 20, 0, 5, 18, "iron"), box(x, x + 18, top - 7, top, 17, "iron"),
    ...[-15, 15].map(z => rod([x + 9, 5, z], [x + 9, top - 7, z], 2.2, "wall")), ...[-6, 6].map(z => rod([x + 9, 5, z], [x + 9, top - 7, z], 0.8)),
    ...plates, rod([x + 9, 66, 0], [x + 9, top - 7, 0], 0.5),
    rod([x, y, -2], [x, y, 2], 4, "iron"),
    rod([x, y, 0], to, 0.6)
  ];
}

export const handle = (joints, more = 5) => [rod(add(joints.handR, [0, 0, more]), add(joints.handL, [0, 0, -more]), 1.6, "metal")];
export const roller = (center, r = 5) => [rod(add(center, [0, 0, -19]), add(center, [0, 0, 19]), r, "pad")];
export const highBar = y => [rod([0, y, -62], [0, y, 62], 1.8), rod([0, 0, 62], [0, y, 62], 2.4), rod([0, 0, -62], [0, y, -62], 2.4)];
