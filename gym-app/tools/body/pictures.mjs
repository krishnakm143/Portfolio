// Two pictures that lie on the skin: one with the fine relief, one with its colours.
import {spawnSync} from "node:child_process";
import {clamp, faces, flats, minus, plus, ramp, shape, size, times, unit} from "./mesh.mjs";
import {insideLine} from "./hair.mjs";
import {away} from "./muscles.mjs";

const save = (pixels, wide, quality, path) => {
  const made = spawnSync("ffmpeg", ["-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", `${wide}x${wide}`, "-i", "-", "-c:v", "libwebp", "-quality", String(quality), path], {input: pixels});
  if (made.status !== 0) throw new Error(`ffmpeg: ${made.error ?? made.stderr}`);
};

// Smooth noise from 0 to 1 in space.
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
export function noise([x, y, z]) {
  const [i, j, k] = [x, y, z].map(Math.floor);
  const [u, v, w] = [x - i, y - j, z - k].map(t => t * t * (3 - 2 * t));
  let sum = 0;
  for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 2; c++) sum += hash(i + a, j + b, k + c) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w);
  return sum;
}
const scaled = (spot, k) => spot.map(value => value * k);

// Calls `dot` for every pixel of the picture that lies on the skin, with the three corners it lies between and how near it is to each.
function cover(wide, skin, dot) {
  const {index, corners} = skin;
  for (let i = 0; i < index.length; i += 3) {
    const three = [index[i], index[i + 1], index[i + 2]];
    const uv = [0, 1, 2].map(k => [flats[corners[i + k]][0] * wide, (1 - flats[corners[i + k]][1]) * wide]);
    const [e1, e2] = [[uv[1][0] - uv[0][0], uv[1][1] - uv[0][1]], [uv[2][0] - uv[0][0], uv[2][1] - uv[0][1]]];
    const det = e1[0] * e2[1] - e1[1] * e2[0];
    if (Math.abs(det) < 1e-9) continue;
    const frame = {e1, e2, det, three};
    const [xs, ys] = [uv.map(([x]) => x), uv.map(([, y]) => y)];
    // A little beyond the edge, so no seam shows.
    const beyond = -Math.min(0.6, 1.6 * wide / 1024 / Math.sqrt(Math.abs(det)));
    for (let py = Math.max(0, Math.floor(Math.min(...ys)) - 2); py <= Math.min(wide - 1, Math.max(...ys) + 2); py++) {
      for (let px = Math.max(0, Math.floor(Math.min(...xs)) - 2); px <= Math.min(wide - 1, Math.max(...xs) + 2); px++) {
        const [dx, dy] = [px + 0.5 - uv[0][0], py + 0.5 - uv[0][1]];
        const [b, c] = [(dx * e2[1] - dy * e2[0]) / det, (dy * e1[0] - dx * e1[1]) / det];
        const mix = [1 - b - c, b, c];
        if (Math.min(...mix) >= beyond) dot((py * wide + px) * 3, mix, frame);
      }
    }
  }
}
const blend = (list, three, mix) => three.reduce((sum, at, k) => sum + list[at] * mix[k], 0);
const pointOf = (place, three, mix) => [0, 1, 2].map(k => place[three[0]][k] * mix[0] + place[three[1]][k] * mix[1] + place[three[2]][k] * mix[2]);

// Red and green tilt the light, blue darkens the lines between the muscles.
export function drawRelief(skin, {place, way, parts, worn}, height, path) {
  const wide = 1024;
  const picture = new Uint8Array(wide * wide * 3).fill(128);
  for (let i = 2; i < picture.length; i += 3) picture[i] = 255;
  cover(wide, skin, (at, mix, {e1, e2, det, three}) => {
    const [p0, p1, p2] = three.map(i => place[i]);
    const along = [0, 1, 2].map(k => ((p1[k] - p0[k]) * e2[1] - (p2[k] - p0[k]) * e1[1]) / det);
    const down = [0, 1, 2].map(k => ((p2[k] - p0[k]) * e1[0] - (p1[k] - p0[k]) * e2[0]) / det);
    const point = pointOf(place, three, mix);
    const part = Object.fromEntries(Object.entries(parts).map(([name, list]) => [name, blend(list, three, mix)]));
    const turn = three.reduce((sum, i, k) => sum + way[i][0] * mix[k], 0);
    // Clothes lie over the lines.
    const bare = 1 - 0.7 * ramp(blend(worn, three, mix), 0, 1);
    const here = height(point, turn, part) * bare;
    const step = 0.12;
    const slope = axis => (height(plus(point, axis, step), turn, part) * bare - here) / step;
    const [su, sv] = [slope(unit(along)), slope(unit(down))];
    const long = Math.hypot(su, sv, 1);
    picture.set([128 - su / long * 127, 128 - sv / long * 127, 255 * clamp(1 + here * 0.9)].map(Math.round), at);
  });
  save(picture, wide, 88, path);
}

const toLight = value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
const toScreen = value => value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055;
const rgb = hex => [1, 3, 5].map(k => toLight(Number.parseInt(hex.slice(k, k + 2), 16) / 255));
const toward = (a, b, t) => a.map((value, k) => value + (b[k] - value) * t);

// The colours of the skin: warmer where blood is near, paler palms, lips, brows, nails, and the shadow of a shaved beard.
export function drawColours(skin, {order, place, way, joints, share, eye, hair}, look, path) {
  const wide = 2048;
  const picture = new Uint8Array(wide * wide * 3);
  const base = rgb(look.skin);
  for (let i = 0; i < picture.length; i++) picture[i] = Math.round(255 * toScreen(base[i % 3]));
  const lips = names => {
    const moves = names.map(shape);
    const list = order.map(point => Math.max(...moves.map(move => size(move.get(point) ?? [0, 0, 0]))));
    const most = Math.max(...list);
    return list.map(value => value / most);
  };
  const mouth = lips(["mouth/mouth-upperlip-volume-incr", "mouth/mouth-lowerlip-volume-incr"]);
  const nipple = place[order.indexOf([...shape("breast/breast-point-incr")].filter(([point]) => order.includes(point) && place[order.indexOf(point)][2] > 0).sort((a, b) => size(b[1]) - size(a[1]))[0][0])];
  const isHand = place.map((_, i) => share(order[i], ["R", "L"].flatMap(side => [`hand${side}`, ...[1, 2, 3, 4, 5].flatMap(finger => [1, 2, 3].map(part => `finger${finger}-${part}${side}`))])));
  const isHead = place.map((_, i) => share(order[i], ["head", "neck"]));
  const tips = joints.fingersR.map(row => ({tip: row[3], line: unit(minus(row[3], row[2]))}));
  const [red, deep, pale, lip, brow, nail] = [look.warm, look.deep, look.pale, look.lip, look.brow, look.nail].map(rgb);
  const near = (point, spot, reach) => Math.exp(-(size(minus([point[0], point[1], Math.abs(point[2])], spot)) ** 2) / (reach * reach));
  // The brow as a soft curve through its four points.
  const brows = Array.from({length: 25}, (_, i) => {
    const t = i / 24;
    const parts = [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3];
    return [0, 1].map(axis => look.browLine.reduce((sum, spot, k) => sum + spot[axis] * parts[k], 0));
  });
  const [thumbSide, handLine] = [unit(minus(joints.fingersR[1][0], joints.fingersR[4][0])), unit(minus(joints.fingersR[2][0], joints.wristR))];
  const palmWay = unit([handLine[1] * thumbSide[2] - handLine[2] * thumbSide[1], handLine[2] * thumbSide[0] - handLine[0] * thumbSide[2], handLine[0] * thumbSide[1] - handLine[1] * thumbSide[0]].map(value => -value));

  cover(wide, skin, (at, mix, {three}) => {
    if (three[0] >= skin.skinCount) return;
    const point = pointOf(place, three, mix);
    const turn = unit([0, 1, 2].map(k => three.reduce((sum, i, n) => sum + way[i][k] * mix[n], 0)));
    const own = [point[0], point[1], Math.abs(point[2])];
    // Nobody's skin has one colour.
    const [broad, small, dots] = [noise(scaled(point, 0.13)), noise(scaled(point, 0.6)), noise(scaled(point, 3.2))];
    let colour = toward(base, broad > 0.5 ? red : deep, Math.abs(broad - 0.5) * 0.5);
    colour = colour.map(value => value * (0.9 + 0.12 * small + 0.08 * dots));
    for (const [spot, reach, part] of [[joints.elbowR, 5, 0.34], [joints.kneeR, 6.5, 0.26], [joints.shoulderR, 9, 0.12]]) colour = toward(colour, red, near(point, spot, reach) * part);
    const hand = blend(isHand, three, mix);
    if (hand > 0.3) {
      const palm = times([turn[0], turn[1], turn[2] * Math.sign(point[2] || 1)], palmWay);
      colour = toward(toward(colour, red, 0.22), pale, 0.75 * ramp(palm, 0.1, 0.6) * hand);
      for (const {tip, line} of tips) {
        const off = minus(own, tip);
        const [back, side] = [-times(off, line), size(plus(off, line, -times(off, line)))];
        if (palm < -0.2 && back > -0.4 && back < 1.3 && side < 1.05) colour = toward(colour, nail, 0.75 * ramp(1.05 - side, 0, 0.25) * ramp(1.3 - back, 0, 0.2));
      }
    }
    if (look.bare) {
      const ring = size(minus(own, nipple));
      colour = toward(colour, lip, 0.62 * (1 - ramp(ring, 0.85, 1.35)));
    }
    if (blend(isHead, three, mix) > 0.4) {
      const [ahead, high, side] = minus(own, eye);
      const face = ramp(turn[0], -0.1, 0.35);
      const spot = (y, z, reach) => Math.exp(-((high - y) ** 2 + (side + eye[2] - z) ** 2) / (reach * reach)) * face;
      // Cheeks, the tip of the nose, ears.
      colour = toward(colour, red, 0.34 * spot(-3, 4.4, 2.1) + 0.42 * spot(-3.6, 0, 1.3) + 0.4 * ramp(side + eye[2], 7.2, 8.4) * ramp(-ahead, 7, 10));
      // Around the eyes.
      colour = toward(colour, deep, 0.5 * Math.exp(-((high / 1.35) ** 2 + (side / 2.3) ** 2)) * face);
      const mouthy = blend(mouth, three, mix);
      colour = toward(colour, lip, ramp(mouthy, 0.24, 0.5) * 0.85 * face);
      if (look.beard) {
        // From the cheekbone line down to the throat, round the mouth.
        const line = -4.7 + 3.4 * ramp(-ahead, 4.5, 8.5);
        const zone = ramp(line - high, 0, 2.4) * ramp(high, -13.5, -10.5) * ramp(ahead, -10.5, -7) * (1 - ramp(mouthy, 0.1, 0.4));
        colour = toward(colour, brow, look.beard * zone * (0.6 + 0.8 * noise(scaled(point, 7))));
      }
      const [far, along] = away([side, high], brows);
      const thick = look.browThick * (1 - 0.72 * along) * (0.72 + 0.28 * ramp(along, 0, 0.16));
      const hairs = 0.7 + 0.5 * noise([side * 9 + high * 5, high * 5 - side * 2, 3]);
      colour = toward(colour, brow, clamp((1 - ramp(Math.sqrt(far), thick * 0.45, thick * 1.15)) * hairs) * 0.92 * ramp(turn[0], 0.05, 0.3));
      // The scalp under the hair.
      const roots = insideLine([ahead, high, own[2]], !look.bare) + (noise(scaled(point, 5)) - 0.5) * 0.9 + (noise(scaled(point, 1.7)) - 0.5) * 0.5;
      colour = toward(colour, brow, 0.92 * ramp(roots, look.roots[0], look.roots[1]) * (1 - ramp(blend(hair.none, three, mix), 0.1, 0.5)));
    }
    picture.set(colour.map(value => Math.round(255 * clamp(toScreen(clamp(value))))), at);
  });
  save(picture, wide, 82, path);
}
