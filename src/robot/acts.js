// What the robot does in each section. `side` is the half of the screen it stands on (0 is the middle).
// `hands` gives the left and right hand positions, in the robot's own space, at time t.
const HIP = [-1.1, 1.15, 0.35];
const wave = Math.sin;

// On phones `high` and `wide` say how much room the robot and its prop need, and `shift` moves it sideways.
export const ACTS = {
  hello: {color: "#ff6a2b", side: -0.32, prop: null, hands: t => [[-1.35, 1.1, 0.5], [1.32 + wave(t * 5) * 0.14, 3.35, 0.55]], sway: 1},
  laptop: {color: "#ffb03a", side: 1, prop: "laptop", hands: t => [[-0.36, 1.68 + Math.max(0, wave(t * 17)) * 0.12, 1.08], [0.36, 1.68 + Math.max(0, wave(t * 17 + 2.2)) * 0.12, 1.08]], look: [0, -0.32]},
  heart: {color: "#ff93ad", side: 1, prop: "heart", hands: t => [[-0.72, 1.45 + wave(t * 2) * 0.04, 1.02], [0.72, 1.45 + wave(t * 2) * 0.04, 1.02]], look: [0, -0.12], face: "love"},
  molecule: {wide: 6.6, shift: -0.65, color: "#74dcbc", side: -1, prop: "molecule", hands: t => [HIP, [1.42, 2.05 + wave(t * 1.6) * 0.07, 0.75]], look: [0.42, 0.05]},
  crowd: {color: "#ffd02e", side: 1, prop: "crowd", hands: t => [[-1.6, 2.65 + wave(t * 3) * 0.2, 0.5], [0.95, 2.35, 1.25]], face: "happy", sway: 1},
  graph: {high: 4.8, color: "#79c3ff", side: -1, prop: "graph", hands: (t, at) => [HIP, at ? reach(at) : [1.5, 2.6, 0.7]], look: "prop"},
  memory: {high: 5.3, color: "#b9a6ff", side: 1, prop: "memory", hands: t => [[-1.25, 1.2, 0.5], [0.55, 2.02 + wave(t * 2) * 0.03, 1.12]], face: "think", look: [0, 0.16]},
  voice: {high: 5.4, color: "#ff8067", side: -1, prop: "voice", hands: t => [[-1.5, 1.9 + wave(t * 4) * 0.25, 0.7], [0.62, 2.1, 1.35]], face: "sing", sway: 1.4},
  table: {color: "#c4e456", side: 1, prop: "table", hands: (t, at) => [[-1.38, 1.2, 1.1], at ?? [1, 1.5, 1.6]], look: "prop"},
  juggle: {high: 5.4, color: "#ffa45c", side: -1, prop: "juggle", hands: t => [[-1.15, 1.6 + wave(t * 7.2) * 0.14, 1.05], [1.15, 1.6 + wave(t * 7.2 + 3) * 0.14, 1.05]], look: "prop"},
  shield: {color: "#dfe3ea", side: 1, prop: "shield", hands: () => [[-1.35, 1.25, 0.5], [1.25, 1.3, 0.6]]},
  bye: {color: "#ff6a2b", side: 1, prop: "party", hands: t => [[-1.6, 3 + wave(t * 6) * 0.2, 0.5], [1.6, 3 + wave(t * 6 + 1) * 0.2, 0.5]], face: "happy", sway: 1.6}
};

// How it answers PromptShield's verdicts.
export const MOODS = {
  allow: {face: "happy", color: "#8fe0a6", hands: t => [[-1.35, 1.2, 0.5], [1.3, 2.3 + wave(t * 6) * 0.1, 0.9]]},
  flag: {face: "doubt", color: "#ffd02e", hands: () => [HIP, [0.6, 2.05, 1.15]]},
  redact: {face: "calm", color: "#b9a6ff", hands: () => [[-0.52, 3.12, 1.42], [0.52, 3.12, 1.42]]},
  block: {face: "angry", color: "#ff5340", hands: t => [[-1.4, 1.3, 0.3], [0.5, 1.65 + wave(t * 9) * 0.03, 1.5]]}
};

function reach([x, y, z]) {
  return [Math.max(0.7, x * 0.8), y * 0.9, Math.max(0.4, z)];
}

// Fits something `high` units tall and `wide` units wide between two heights on the screen, in the middle of any spare room.
// Returns the view height in world units and the height that sits in the middle of the screen.
export function fit({top, foot}, high, wide, w, h) {
  const room = Math.max(80, foot - top), v = Math.max(high * h / room, wide * h / w), spare = room - high * h / v;
  return {v, y: ((foot - spare / 2) / h - 0.5) * v};
}

// The section that holds the middle of the screen. `spans` are [top, bottom] page positions in order.
export function actAt(middle, spans) {
  let at = 0;
  spans.forEach(([top], i) => { if (middle >= top) at = i; });
  return at;
}

// Where the elbow goes for a two-part arm of lengths a and b. It bends toward `pole`. Returns [elbow, hand].
export function bend(shoulder, target, a, b, pole) {
  const d = target.map((v, i) => v - shoulder[i]), far = Math.hypot(...d) || 1e-6;
  const len = Math.min(far, (a + b) * 0.999), dir = d.map(v => v / far);
  const along = (a * a - b * b + len * len) / (2 * len), out = Math.sqrt(Math.max(0, a * a - along * along));
  const dot = pole.reduce((s, v, i) => s + v * dir[i], 0), side = pole.map((v, i) => v - dot * dir[i]), n = Math.hypot(...side) || 1;
  return [shoulder.map((v, i) => v + dir[i] * along + side[i] / n * out), shoulder.map((v, i) => v + dir[i] * len)];
}
