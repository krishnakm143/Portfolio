// The camera's route through the house. Each stop names a pose; the DOM decides their order
// (elements with data-stop, in page order). Everything here is plain numbers, so it is testable.

const X = 100; // the interior is built away from the house's outside, and the door is a cut between them

// A pose that frames an object on a wall: the camera stands `dist` in front of it, shifted
// sideways so the object sits on one side of the frame and the text card fits on the other.
// `normal` points from the wall into the room. `side` -1 puts the object left of centre.
export function framed({at, normal, dist = 3, side = -1, rise = 0}, portrait) {
  const [nx, , nz] = normal;
  const right = [nz, 0, -nx]; // the viewer's right when facing the wall
  const shift = portrait ? 0 : -side * dist * 0.42;
  const d = portrait ? dist * (dist > 2.5 ? 1.62 : 1.4) : dist;
  const pos = [at[0] + nx * d + right[0] * shift, at[1] + 0.05 + rise, at[2] + nz * d + right[2] * shift];
  // On a phone the card covers the bottom of the screen, so look a little below the object.
  const look = [at[0] + right[0] * shift * 0.72, at[1] - (portrait ? 0.55 : 0.08), at[2] + right[2] * shift * 0.72];
  return {pos, look};
}

const wall = (at, normal, extra = {}) => ({frame: {at, normal, ...extra}});

// Screens and frames are also built from these positions, so the camera and the objects agree.
export const SPOTS = {
  jobs: [-2, -5.5, -9, -12.5].map(z => ({at: [X - 1.47, 1.6, z], normal: [1, 0, 0]})),
  screens: {
    mori: {at: [94.06, 1.75, -16.6], normal: [1, 0, 0]},
    pharmasuper: {at: [94.06, 1.75, -19.2], normal: [1, 0, 0]},
    evenuefy: {at: [94.06, 1.75, -21.8], normal: [1, 0, 0]},
    tracelab: {at: [97, 1.8, -23.94], normal: [0, 0, 1]},
    forge: {at: [100, 1.8, -23.94], normal: [0, 0, 1]},
    driftwatch: {at: [103, 1.8, -23.94], normal: [0, 0, 1]},
    askudit: {at: [105.94, 1.75, -15.9], normal: [-1, 0, 0]},
    careloop: {at: [105.94, 1.75, -18.5], normal: [-1, 0, 0]},
    trialmatch: {at: [100.4, 1.16, -19.55], normal: [0, 0, 1], small: true}
  },
  shield: [100, 2.55, -19.6]
};

export const STOPS = {
  outside: {pos: [4.2, 2.3, 23], look: [-0.8, 3.1, 0], portrait: {pos: [-1, 2.6, 27], look: [-1.4, 2.6, 0]}},
  door: {
    pos: [-1.2, 1.55, 8.2], look: [-2.5, 1.35, 4.5],
    portrait: {pos: [-2.5, 1.5, 9.4], look: [-2.5, 1.1, 4.5]},
    via: [[0.5, 1.9, 15]],
    exit: {pos: [-2.5, 1.35, 4.4], look: [-2.5, 1.35, 0]}
  },
  ...Object.fromEntries(SPOTS.jobs.map(({at, normal}, i) => [`job${i}`, {
    ...wall(at, normal, {dist: 2.2, side: -1}),
    ...(i === 0 ? {enter: {pos: [X, 1.6, 2.4], look: [X, 1.55, -6]}, cut: true} : {})
  }])),
  ...Object.fromEntries(Object.entries(SPOTS.screens).map(([id, s]) => [id, wall(s.at, s.normal, {
    dist: s.small ? 1.5 : 2.9, side: s.normal[0] < 0 ? 1 : -1, rise: s.small ? 0.3 : 0
  })])),
  shield: {pos: [102.6, 1.3, -15.2], look: [100.6, 2.3, -19.6], portrait: {pos: [100.4, 1.2, -14.6], look: [100, 1.9, -19.6]}},
  library: {pos: [107.4, 1.75, -21.0], look: [111.6, 1.35, -26.5], portrait: {pos: [107.2, 1.7, -21.6], look: [110.5, 1.2, -26.6]}},
  terrace: {pos: [116.2, 1.9, -22.6], look: [130, 3.6, -21.5], portrait: {pos: [115.6, 1.9, -22.6], look: [130, 2.6, -22.6]}}
};

// Extra points the camera passes through on its way to a stop, so it never walks through a wall.
const VIA = {
  mori: [[100, 1.65, -12.5], [99.5, 1.65, -14.6]],
  askudit: [[101.5, 1.7, -19]],
  shield: [[102.2, 1.5, -17]],
  library: [[104.2, 1.7, -22], [105.6, 1.7, -22]],
  terrace: [[112.6, 1.8, -22.8], [114.4, 1.85, -22.8]]
};

export function poseOf(key, portrait) {
  const stop = STOPS[key];
  if (!stop) throw new Error(`Unknown stop ${key}`);
  if (stop.frame) return framed(stop.frame, portrait);
  return portrait && stop.portrait ? stop.portrait : {pos: stop.pos, look: stop.look};
}

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const ease = t => t * t * (3 - 2 * t);
const easeIn = t => t * t * t;
const easeOut = t => 1 - (1 - t) ** 3;

// Centripetal-free Catmull-Rom through the points, with the ends doubled.
function spline(points, t) {
  if (points.length === 2) return mix(points[0], points[1], t);
  const n = points.length - 1;
  const f = Math.min(n - 1e-9, t * n);
  const i = Math.floor(f);
  const u = f - i;
  const p0 = points[Math.max(0, i - 1)], p1 = points[i], p2 = points[i + 1], p3 = points[Math.min(n, i + 2)];
  return p1.map((_, k) => {
    const a = p0[k], b = p1[k], c = p2[k], d = p3[k];
    return 0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u * u * u);
  });
}

const bump = (x, from, peak, to) => (x <= from || x >= to ? 0 : x < peak ? ease((x - from) / (peak - from)) : ease((to - x) / (to - peak)));

// `stage` is a fractional index into `keys` (see stages.js). Returns where the camera is,
// what it looks at, how bright the white-out flash is, and how far the front door is open (0..1).
export function cameraAt(stage, keys, portrait = false) {
  const last = keys.length - 1;
  const s = Math.min(Math.max(stage, 0), last);
  const i = Math.min(Math.floor(s), Math.max(0, last - 1));
  const t = last === 0 ? 0 : s - i;
  const fromKey = keys[i], toKey = keys[Math.min(i + 1, last)];
  const a = poseOf(fromKey, portrait), b = poseOf(toKey, portrait);
  const to = STOPS[toKey];
  const door = fromKey === "door" ? Math.min(1, t / 0.42) : keys.indexOf("door") >= 0 && s > keys.indexOf("door") ? 1 : 0;

  if (to.cut && STOPS[fromKey].exit) {
    const exit = STOPS[fromKey].exit, enter = to.enter;
    const flash = bump(t, 0.3, 0.5, 0.72);
    if (t < 0.5) {
      const u = easeIn(t / 0.5);
      return {pos: mix(a.pos, exit.pos, u), look: mix(a.look, exit.look, u), flash, door: easeOut(Math.min(1, t / 0.32)), inside: false};
    }
    const u = easeOut((t - 0.5) / 0.5);
    return {pos: mix(enter.pos, b.pos, u), look: mix(enter.look, b.look, u), flash, door: 1, inside: true};
  }

  const via = (to.via || VIA[toKey] || []);
  const pos = spline([a.pos, ...via, b.pos], t);
  const look = mix(a.look, b.look, ease(t));
  const insideFrom = keys.indexOf("job0");
  return {pos, look, flash: 0, door: fromKey === "door" ? easeOut(Math.min(1, t / 0.32)) : door, inside: insideFrom >= 0 && s >= insideFrom};
}
