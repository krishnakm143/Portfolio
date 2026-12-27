import {viewOf} from "./moves.js";
import {SHOTS} from "./shots.js";

// The camera of the form guide. It shows the whole body first and then goes where there is something to learn:
// the muscle that works, the other side, the joint that bends. One look for each rep.
const LOOKS = ["whole", "muscle", "other", "joint"];
const REGION = {quads: "legs", glutes: "legs", hams: "legs", calves: "shins", biceps: "arms", triceps: "arms", shoulders: "arms", chest: "upper", back: "upper", abs: "middle"};

export const regionOf = move => move.region ?? REGION[move.work[0]] ?? "upper";
export const otherOf = name => name === "front" ? "side" : "front";

// Where the camera should be and what is drawn over the picture. `look` is one of the looks above, "ready" or "mistake".
export function shotOf(move, look) {
  const main = move.view ?? "side";
  const [yaw, pitch] = viewOf(move, look === "other" ? otherOf(main) : look === "mistake" ? move.wrong.view ?? main : main);
  const shot = {yaw, pitch, near: 0, closer: 0, path: 1, angle: 0, names: 0};
  if (look === "ready") return {...shot, path: 0, names: 1};
  if (look === "muscle") return {...shot, ...Object.fromEntries(["yaw", "pitch"].map((name, i) => [name, (move.muscle ?? SHOTS[move.id])[i]])), near: 0.9, path: 0, names: 1};
  if (look === "joint") return {...shot, near: 0.8, path: 0.6, angle: 1};
  if (look === "mistake") return {...shot, closer: 0.9, path: 0};
  return look === "whole" ? {...shot, angle: 1} : shot;
}

export const lookOf = rep => LOOKS[((rep % LOOKS.length) + LOOKS.length) % LOOKS.length];

// Moves a number to its goal like a camera on a heavy arm: it starts slowly and comes to rest without a bump.
export function chase(one, goal, step, seconds) {
  const pull = 2 / seconds;
  const x = pull * step;
  const left = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const off = one.value - goal;
  const push = (one.speed + pull * off) * step;
  one.speed = (one.speed - pull * push) * left;
  one.value = goal + (off + push) * left;
  if (Math.abs(one.value - goal) < 0.002 && Math.abs(one.speed) < 0.01) Object.assign(one, {value: goal, speed: 0});
}

// The same direction, written so that the camera takes the short way round.
export const nearest = (yaw, from) => yaw + 360 * Math.round((from - yaw) / 360);
