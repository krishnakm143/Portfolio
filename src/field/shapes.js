// Every shape returns count points as [x, y, z, accent], roughly inside a unit sphere.
// accent 1 is marigold, 0 is ice. Points are in random order, so any prefix is a thinner copy of the shape.
import {mulberry32 as seeded} from "./random";

const TAU = Math.PI * 2;

function build(count, point, seed = 7) {
  const random = seeded(seed);
  const out = new Float32Array(count * 4);
  for (let i = 0; i < count; i += 1) out.set(point(random), i * 4);
  return out;
}

const pick = (random, list) => list[Math.floor(random() * list.length)];
const lerp = (a, b, t) => a + (b - a) * t;
const jitter = (random, amount) => (random() - 0.5) * amount;

function ball(random, [x, y, z], radius) {
  const u = random() * 2 - 1;
  const angle = random() * TAU;
  const r = radius * Math.cbrt(random());
  const s = Math.sqrt(1 - u * u);
  return [x + r * s * Math.cos(angle), y + r * u, z + r * s * Math.sin(angle)];
}

function along(random, a, b, spread = 0.012) {
  const t = random();
  return [0, 1, 2].map(k => lerp(a[k], b[k], t) + jitter(random, spread));
}

function scatter(count) {
  return build(count, random => [jitter(random, 5), jitter(random, 3.2), jitter(random, 3), random() < 0.06 ? 1 : 0]);
}

// A day of glucose readings: three meals, three peaks, and the target band.
function glucoseAt(x) {
  const peak = (at, height, width) => height * Math.exp(-(((x - at) / width) ** 2));
  return -0.32 + peak(-0.6, 0.62, 0.13) + peak(-0.02, 0.85, 0.15) + peak(0.58, 0.5, 0.14) + 0.03 * Math.sin(x * 19);
}

function glucose(count) {
  return build(count, random => {
    const roll = random();
    const x = random() * 2 - 1;
    const y = glucoseAt(x);
    if (roll < 0.4) return [x, y + jitter(random, 0.022), jitter(random, 0.03), y > 0.12 ? 1 : 0];
    if (roll < 0.8) return [x, lerp(-0.62, y, random() ** 0.6), jitter(random, 0.02) - 0.02, 0];
    if (roll < 0.9) return [x, 0.12 + jitter(random, 0.008), 0, 0];
    return [x, -0.62 + jitter(random, 0.008), 0, 0];
  });
}

// Caffeine: a six-ring and a five-ring sharing an edge, with its real substituents.
function molecule(count) {
  const side = 0.4;
  const polar = (cx, radius, deg) => [cx + radius * Math.cos((deg * Math.PI) / 180), radius * Math.sin((deg * Math.PI) / 180), 0];
  const cx = -0.24;
  const [C5, C6, N1, C2, N3, C4] = [30, 90, 150, 210, 270, 330].map(d => polar(cx, side, d));
  const fiveRadius = side / (2 * Math.sin(Math.PI / 5));
  const fiveX = cx + side * Math.cos(Math.PI / 6) + side / (2 * Math.tan(Math.PI / 5));
  const [N7, C8, N9] = [72, 0, -72].map(d => polar(fiveX, fiveRadius, d));
  const outward = ([x, y], fromX) => {
    const length = Math.hypot(x - fromX, y);
    return [x + ((x - fromX) / length) * side * 0.95, y + (y / length) * side * 0.95, 0];
  };
  const [O6, M1, O2, M3, M7] = [outward(C6, cx), outward(N1, cx), outward(C2, cx), outward(N3, cx), outward(N7, fiveX)];
  const bonds = [
    [C5, C6], [C6, N1], [N1, C2], [C2, N3], [N3, C4], [C4, C5], [C5, N7], [N7, C8], [C8, N9], [N9, C4],
    [N1, M1], [N3, M3], [N7, M7], [C6, O6], [C2, O2]
  ];
  const doubled = new Set([5, 8, 13, 14]);
  const nitrogen = [N1, N3, N7, N9];
  const others = [C2, C4, C5, C6, C8, O6, O2, M1, M3, M7];
  return build(count, random => {
    const roll = random();
    if (roll < 0.3) return [...ball(random, pick(random, nitrogen), 0.095), 1];
    if (roll < 0.68) return [...ball(random, pick(random, others), 0.078), 0];
    const index = Math.floor(random() * bonds.length);
    const [a, b] = bonds[index];
    const p = along(random, a, b, 0.014);
    if (doubled.has(index)) {
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const side2 = random() < 0.5 ? 0.024 : -0.024;
      p[0] += (-(b[1] - a[1]) / length) * side2;
      p[1] += ((b[0] - a[0]) / length) * side2;
    }
    return [...p, 0];
  });
}

// An auditorium: curved rows that rise away from the stage. Marigold seats are taken.
function seating(count) {
  const seats = [];
  const random = seeded(23);
  for (let row = 0; row < 10; row += 1) {
    const radius = 0.42 + row * 0.095;
    const span = 1.15;
    const inRow = Math.floor((radius * span * 2) / 0.085);
    for (let s = 0; s < inRow; s += 1) {
      if (Math.abs(s - inRow / 2) < 1) continue; // centre aisle
      const angle = lerp(-span, span, s / (inRow - 1));
      seats.push([Math.sin(angle) * radius, row * 0.055 - 0.3, 0.62 - Math.cos(angle) * radius, random() < 0.36 ? 1 : 0]);
    }
  }
  return build(count, r => {
    if (r() < 0.12) return [jitter(r, 0.62), -0.36 + jitter(r, 0.03), 0.62 + jitter(r, 0.2), 0];
    const [x, y, z, taken] = pick(r, seats);
    return [x + jitter(r, 0.05), y + r() * 0.055, z + jitter(r, 0.045), taken];
  });
}

// A knowledge graph with one multi-hop path lit up.
function graph(count) {
  const random = seeded(11);
  const nodes = [];
  while (nodes.length < 34) {
    const p = ball(random, [0, 0, 0], 1);
    p[1] *= 0.82;
    if (nodes.every(n => Math.hypot(n[0] - p[0], n[1] - p[1], n[2] - p[2]) > 0.3)) nodes.push(p);
  }
  const distance = (a, b) => Math.hypot(...a.map((v, k) => v - b[k]));
  const edges = [];
  nodes.forEach((a, i) => {
    nodes
      .map((b, j) => [distance(a, b), j])
      .sort((m, n) => m[0] - n[0])
      .slice(1, 4)
      .forEach(([, j]) => edges.push([a, nodes[j]]));
  });
  const path = [nodes.reduce((a, b) => (a[0] < b[0] ? a : b))];
  while (path.length < 5) {
    const here = path[path.length - 1];
    const target = here[0] + 0.45;
    path.push(
      nodes
        .filter(n => !path.includes(n))
        .reduce((a, b) => (Math.abs(a[0] - target) + distance(a, here) * 0.5 < Math.abs(b[0] - target) + distance(b, here) * 0.5 ? a : b))
    );
  }
  return build(count, r => {
    const roll = r();
    if (roll < 0.22) return [...ball(r, pick(r, path), 0.075), 1];
    if (roll < 0.4) {
      const i = Math.floor(r() * (path.length - 1));
      return [...along(r, path[i], path[i + 1], 0.02), 1];
    }
    if (roll < 0.72) return [...ball(r, pick(r, nodes), 0.045), 0];
    return [...along(r, ...pick(r, edges), 0.008), 0];
  });
}

// Memory layers: a sparse top layer narrows the search, denser layers below refine it.
function layers(count) {
  const levels = [3, 5, 8].map((n, level) =>
    Array.from({length: n * n}, (_, i) => [((i % n) / (n - 1) - 0.5) * 1.6, 0.68 - level * 0.68, (Math.floor(i / n) / (n - 1) - 0.5) * 1.3])
  );
  const route = [levels[0][4], levels[0][5], levels[1][14], levels[1][19], levels[2][47], levels[2][55]];
  return build(count, random => {
    const roll = random();
    if (roll < 0.12) return [...ball(random, pick(random, route), 0.06), 1];
    if (roll < 0.25) {
      const i = Math.floor(random() * (route.length - 1));
      return [...along(random, route[i], route[i + 1], 0.016), 1];
    }
    const level = Math.floor(random() * 3);
    if (roll < 0.62) return [...ball(random, pick(random, levels[level]), 0.032), 0];
    const n = [3, 5, 8][level];
    const line = (Math.floor(random() * n) / (n - 1) - 0.5) * (random() < 0.5 ? 1 : -1);
    const run = random() - 0.5;
    const y = 0.68 - level * 0.68;
    return random() < 0.5 ? [line * 1.6, y, run * 1.3, 0] : [run * 1.6, y, line * 1.3, 0];
  });
}

// Speech: bars under a spoken-phrase envelope. The shader makes them move.
function wave(count) {
  const bars = 46;
  const envelope = t => Math.abs(Math.sin(t * 9.5) * Math.sin(t * 3.2 + 0.4)) * Math.sin(t * Math.PI) ** 0.6 * 0.86 + 0.05;
  return build(count, random => {
    const bar = Math.floor(random() * bars);
    const t = bar / (bars - 1);
    const height = envelope(t);
    return [t * 2 - 1 + jitter(random, 0.018), (random() * 2 - 1) * height, jitter(random, 0.05), t < 0.42 ? 1 : 0];
  });
}

// A query result: a header row, columns of values, and the row that answers the question.
function table(count) {
  const columns = [-1, -0.62, -0.12, 0.34, 1];
  const rows = 9;
  const height = 1.3 / rows;
  const widths = Array.from({length: rows * 4}, (_, i) => 0.35 + 0.5 * Math.abs(Math.sin(i * 12.9898)));
  return build(count, random => {
    const roll = random();
    const row = Math.floor(random() * rows);
    const top = 0.65 - row * height;
    if (roll < 0.2) return [random() * 2 - 1, 0.65 - Math.floor(random() * (rows + 1)) * height, 0, 0];
    if (roll < 0.3) return [pick(random, columns), 0.65 - random() * 1.3, 0, 0];
    const c = Math.floor(random() * 4);
    const left = columns[c];
    const width = columns[c + 1] - left;
    if (roll < 0.45) return [random() * 2 - 1, 0.65 - 5 * height - random() * height, 0.03, 1];
    const fill = row === 0 ? 0.8 : widths[row * 4 + c] * 0.85;
    const thickness = row === 0 ? 0.6 : 0.3;
    return [left + width * (0.08 + random() * fill), top - height * (0.5 + jitter(random, thickness)), 0.015, 0];
  });
}

// One request in, seven providers out, with the chosen route lit.
function router(count) {
  const ends = Array.from({length: 7}, (_, i) => 0.84 - i * 0.28);
  const curve = (y, t) => [lerp(-0.12, 0.88, t), y * (t * t * (3 - 2 * t))];
  return build(count, random => {
    const roll = random();
    if (roll < 0.16) return [...ball(random, [-0.2, 0, 0], 0.16), 1];
    if (roll < 0.26) return [lerp(-1, -0.3, random()), jitter(random, 0.02), jitter(random, 0.02), 1];
    const i = Math.floor(random() * 7);
    const chosen = i === 2 ? 1 : 0;
    if (roll < 0.52) return [...ball(random, [0.92, ends[i], 0], 0.07), chosen];
    const [x, y] = curve(ends[i], random());
    return [x, y + jitter(random, 0.014), jitter(random, 0.02), chosen];
  });
}

function shield(count) {
  const halfWidth = y => (y > 0.1 ? 0.74 : 0.74 * Math.sqrt(Math.max(0, 1 - ((0.1 - y) / 1.02) ** 1.7)));
  const top = x => 0.72 + 0.14 * (1 - Math.abs(x) / 0.74) ** 1.4;
  return build(count, random => {
    const roll = random();
    const bulge = (x, y) => 0.3 * (1 - (x * x) / 0.6 - (y * y) / 1.4);
    if (roll < 0.4) {
      const y = lerp(-0.92, 0.72, random());
      const x = halfWidth(y) * (random() < 0.5 ? -1 : 1) + jitter(random, 0.03);
      return [x, y, bulge(x, y), 0];
    }
    if (roll < 0.52) {
      const x = jitter(random, 1.48);
      return [x, top(x) + jitter(random, 0.03), bulge(x, 0.72), 0];
    }
    if (roll < 0.72) {
      // tick mark
      const [a, b] = random() < 0.36 ? [[-0.3, -0.02], [-0.07, -0.27]] : [[-0.07, -0.27], [0.36, 0.27]];
      const t = random();
      const x = lerp(a[0], b[0], t) + jitter(random, 0.075);
      const y = lerp(a[1], b[1], t) + jitter(random, 0.075);
      return [x, y, bulge(x, y) + 0.05, 1];
    }
    const y = lerp(-0.9, 0.72, random());
    const x = halfWidth(y) * (random() * 2 - 1);
    return [x, y, bulge(x, y), 0];
  });
}

// Everything comes to rest.
function floor(count) {
  return build(count, random => {
    const x = Math.round((random() * 2 - 1) * 60) / 60;
    const z = Math.round((random() * 2 - 1) * 34) / 34;
    return [x + jitter(random, 0.006), 0, z + jitter(random, 0.006), random() < 0.05 ? 1 : 0];
  });
}

export const shapes = {scatter, glucose, molecule, seating, graph, layers, wave, table, router, shield, floor};

// Samples points from the pixels of rendered text. Width spans -1..1. Returns null if there is no 2D canvas.
export function textShape(count, lines, font) {
  const ctx = document.createElement("canvas").getContext("2d", {willReadFrequently: true});
  if (!ctx) return null;
  const size = 220;
  const setFont = () => {
    ctx.font = `800 ${size}px ${font}`;
    if ("fontStretch" in ctx) ctx.fontStretch = "expanded";
    ctx.textBaseline = "alphabetic";
  };
  setFont();
  const widths = lines.map(l => ctx.measureText(l).width);
  const width = Math.ceil(Math.max(...widths));
  const height = Math.ceil(size * 0.86 * lines.length);
  ctx.canvas.width = width;
  ctx.canvas.height = height;
  setFont();
  lines.forEach((line, i) => ctx.fillText(line, 0, size * (0.78 + i * 0.86)));
  const {data} = ctx.getImageData(0, 0, width, height);
  const inked = [];
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) if (data[(y * width + x) * 4 + 3] > 128) inked.push(x, y);
  if (!inked.length) return null;
  return build(count, random => {
    const i = Math.floor((random() * inked.length) / 2) * 2;
    return [
      ((inked[i] + random()) / width) * 2 - 1,
      (height / 2 - inked[i + 1] - random()) * (2 / width),
      jitter(random, 0.02),
      random() < 0.05 ? 1 : 0
    ];
  });
}
