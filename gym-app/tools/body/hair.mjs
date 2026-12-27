// Where hair grows, how long it is and which way it is combed.
import {clamp, minus, plus, ramp, shape, size, smooth, times, unit} from "./mesh.mjs";

// Distance from the hairline in centimetres, above 0 where hair grows. Measured from the eye: ahead, up, side.
export function insideLine([ahead, high, side], woman) {
  // The line goes from the neck up behind the ear, over it, down in front of it and over the temple to the forehead.
  const line = [[-18, -7.2], [-13, -6.4], [-10.8, -4.4], [-9.9, -1], [-9, 1.1], [-7, 1.1], [-6.2, -1.7], [-4.9, -1.5], [-4.2, 1.9], [-3.4, 3.4], [-1.8, 5.4], [-0.9, 6.7], [4, 7.2]];
  const sunk = woman ? 0.3 : 0;
  const next = line.findIndex(([x]) => x >= ahead);
  if (next < 0) return -9;
  const [[x0, y0], [x1, y1]] = next === 0 ? [line[0], line[1]] : [line[next - 1], line[next]];
  const least = y0 + (y1 - y0) * clamp((ahead - x0) / (x1 - x0));
  const slope = (y1 - y0) / (x1 - x0);
  return (high - least - sunk - (woman ? 0.05 : 0.02) * side) / Math.hypot(1, Math.min(2, slope));
}

export function growHair({order, place, near, way, share, eye, headAt}, woman) {
  // The shape that turns an ear out also moves the skin around it a little.
  const ears = new Set(["l-ear-wing-incr", "r-ear-wing-incr"].flatMap(name => {
    const moves = [...shape(`ears/${name}`)].map(([point, move]) => [point, size(move)]);
    const most = Math.max(...moves.map(([, far]) => far));
    return moves.filter(([, far]) => far > most * 0.1).map(([point]) => point);
  }));
  const none = place.map((_, i) => Number(share(order[i], ["head", "neck"]) < 0.5 || ears.has(order[i])));
  const inside = place.map((spot, i) => none[i] ? -4 : insideLine([spot[0] - eye[0], spot[1] - eye[1], Math.abs(spot[2])], woman) + 0.25);
  // The knot sits low at the back of the head: free of the floor in the hollow of the neck, and of anything held overhead.
  const middle = [headAt[0] + 1.2, eye[1] + 1.5, 0];
  const axis = unit([-0.84, -0.54, 0]);
  const knot = plus(middle, axis, 0.9 + Math.max(...place.map((spot, i) => none[i] || times(unit(minus(spot, middle)), axis) < 0.95 ? 0 : times(minus(spot, middle), axis))));
  const long = inside.map((value, i) => {
    if (value <= 0) return 0;
    const high = place[i][1] - eye[1];
    if (woman) return 0.12 + 0.95 * ramp(value, 0, 3.2);
    // Short at the sides, longer on top.
    return (0.16 + 0.5 * ramp(value, 0, 3)) + 1.9 * ramp(high, 4.6, 8.6) * ramp(value, 0, 1.6);
  });
  const comb = place.map((spot, i) => {
    const off = minus(spot, middle);
    const goal = woman ? minus(knot, spot) : [0.75 - 0.05 * off[0], 0.42, 0.35 * Math.sign(off[2] || 1) * ramp(Math.abs(off[2]), 2, 6) - 0.35];
    return unit(plus(goal, way[i], -times(goal, way[i])));
  });
  // Across the strands: around the knot for hair that is tied back, around the head's top otherwise.
  const strand = place.map(spot => {
    const off = minus(spot, middle);
    const flat = plus(off, axis, -times(off, axis));
    return [Math.atan2(Math.abs(flat[2]), flat[0] * axis[1] - flat[1] * axis[0]) * 9, size(minus(spot, knot))];
  });
  return {none, inside: smooth(inside, near, 1), long: smooth(long, near, 1), comb: smooth(comb, near, 2).map(unit), strand, knot, axis};
}

// A knot of hair: a flat ball with a groove that winds around it.
export function makeKnot({knot, axis}) {
  const [RINGS, AROUND] = [18, 36];
  const side = [0, 0, 1];
  const ahead = [axis[1], -axis[0], 0];
  const points = [];
  const faces = [];
  for (let i = 0; i <= RINGS; i++) {
    const up = Math.PI * i / RINGS;
    for (let k = 0; k <= AROUND; k++) {
      const turn = Math.PI * 2 * k / AROUND;
      const wind = Math.sin(turn * 2 + up * 5);
      const wide = 3.5 * Math.sin(up) ** 0.8 * (1 + 0.05 * wind);
      const spot = plus(plus(plus(knot, axis, Math.cos(up) * 2.1), ahead, Math.cos(turn) * wide), side, Math.sin(turn) * wide);
      // Strands wind around the knot.
      points.push({spot, strand: [up * 5.2 + turn * 0.9, turn * 3], light: 0.5 + 0.5 * ramp(Math.cos(up), -0.9, 0.3)});
    }
  }
  for (let i = 0; i < RINGS; i++) for (let k = 0; k < AROUND; k++) {
    const a = i * (AROUND + 1) + k;
    faces.push([a, a + AROUND + 1, a + 1], [a + 1, a + AROUND + 1, a + AROUND + 2]);
  }
  return {points, faces};
}
