// Trainers: rings of a soft box from heel to toe, instead of the bare feet.
import {cross, minus, ramp, unit} from "./mesh.mjs";

const curve = (list, at) => {
  const next = list.findIndex(([x]) => x >= at);
  if (next <= 0) return list[next === 0 ? 0 : list.length - 1][1];
  const [[x0, y0], [x1, y1]] = [list[next - 1], list[next]];
  return y0 + (y1 - y0) * ramp(at, x0, x1);
};

export function makeShoes({place, isFoot, joints, floor}) {
  const bare = place.filter((_, at) => isFoot[at] > 0.5 && place[at][1] < joints.ankleR[1]);
  const [heel, tip] = [Math.min(...bare.map(([x]) => x)) - 0.9, Math.max(...bare.map(([x]) => x)) + 1.6];
  const middles = Array.from({length: 6}, (_, i) => {
    const x = heel + 3 + (tip - heel - 8) * i / 5;
    const list = bare.filter(spot => spot[2] > 0 && Math.abs(spot[0] - x) < 3).map(spot => spot[2]);
    return [x, (Math.min(...list) + Math.max(...list)) / 2];
  });
  const [RINGS, AROUND] = [44, 44];
  const closed = part => Math.sqrt(Math.max(0, 1 - Math.max(0, part) ** 2.3));
  const points = [];
  const faces = [];
  for (const side of [1, -1]) {
    const first = points.length;
    for (let i = 0; i <= RINGS; i++) {
      const long = (1 - Math.cos(Math.PI * i / RINGS)) / 2;
      const x = heel + long * (tip - heel);
      const middle = side * curve(middles, x);
      const round = Math.min(1, closed((0.16 - long) / 0.16), closed((long - 0.74) / 0.26));
      const wide = curve([[0, 3.9], [0.3, 4], [0.68, 5.3], [1, 5.1]], long) * round;
      const tall = curve([[0, 9.4], [0.05, 11.2], [0.17, 9.3], [0.33, 10.7], [0.52, 8.3], [0.7, 6.5], [0.86, 5.6], [0.95, 5], [1, 3.8]], long);
      // The sole is thicker at the heel and turns up at the toe.
      const thick = 3.5 - 1.2 * ramp(long, 0.3, 0.8);
      const spring = 1.5 * ramp(long, 0.76, 1) ** 1.6;
      for (let k = 0; k < AROUND; k++) {
        const turn = k / AROUND * Math.PI * 2;
        const [up, out] = [Math.sin(turn), Math.cos(turn)];
        const power = up > 0 ? 2.3 : 7;
        const fit = 1 / (Math.abs(up) ** power + Math.abs(out) ** power) ** (1 / power);
        const base = 2.3;
        const y = up > 0 ? base + up * fit * (tall - base) * (0.4 + 0.6 * round) : base + up * fit * base;
        // The sole is a little wider than the shoe, with a step where they meet. The tongue stands up between the laces.
        const flare = 1 + 0.13 * (1 - ramp(y, thick - 0.25, thick + 0.35));
        const tongue = Math.exp(-((out / 0.3) ** 2)) * (up > 0 ? 1 : 0) * ramp(long, 0.24, 0.34) * (1 - ramp(long, 0.62, 0.7)) * 0.45;
        points.push({side, spot: [x, floor - 1 + y + spring + tongue, middle + out * fit * wide * flare], bend: ramp(x, joints.ballR[0] - 2.5, joints.ballR[0] + 1.5), light: 0.42 + 0.58 * ramp(y, 0, 3), long, y: y / thick, across: out * fit * wide});
      }
    }
    for (let i = 0; i < RINGS; i++) {
      for (let k = 0; k < AROUND; k++) {
        const [a, b] = [first + i * AROUND + k, first + i * AROUND + (k + 1) % AROUND];
        faces.push([a, a + AROUND, b], [b, a + AROUND, b + AROUND]);
      }
    }
  }
  const sums = points.map(() => [0, 0, 0]);
  for (const face of faces) {
    const [a, b, c] = face.map(at => points[at].spot);
    const way = cross(minus(b, a), minus(c, a));
    for (const at of face) way.forEach((value, k) => { sums[at][k] += value; });
  }
  points.forEach((point, i) => { point.normal = unit(sums[i]); });
  return {points, faces};
}
