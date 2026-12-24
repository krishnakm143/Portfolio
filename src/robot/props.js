import * as THREE from "three";
import {BLUE, INK, LILAC, MINT, ORANGE, QUARTER, RED, WHITE, YELLOW, ball, flat, paint, part, rbox, ring, stretch, tube} from "./parts";

const {sin, cos, PI, abs, max} = Math;
const M = new THREE.Object3D();
function many(g, geometry, color, count) {
  const m = new THREE.InstancedMesh(geometry, paint(color), count);
  m.castShadow = true; m.frustumCulled = false; g.add(m);
  m.put = (i, x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => { M.position.set(x, y, z); M.rotation.set(rx, ry, rz); M.scale.set(sx, sy, sz); M.updateMatrix(); m.setMatrixAt(i, M.matrix); };
  return m;
}

// Each builder fills a group and returns update(t, hand), which may return the point the robot should follow.
export const PROPS = {
  laptop(g) {
    part(g, tube(1.15, 0.09), paint(WHITE), 0, 1.42, 1.35);
    part(g, tube(0.08, 1.4), paint(INK), 0, 0.7, 1.35); part(g, tube(0.5, 0.07, 0.56), paint(INK), 0, 0.035, 1.35);
    part(g, rbox(1.25, 0.06, 0.8, 0.028), paint("#c9c2bd"), 0, 1.5, 1.25);
    part(g, rbox(1.25, 0.82, 0.05, 0.024), paint(INK), 0, 1.9, 1.76, 0.24);
    part(g, tube(0.11, 0.02), paint(ORANGE), 0, 1.9, 1.795, QUARTER + 0.24);
    part(g, tube(0.13, 0.24, 0.11), paint(RED), 0.86, 1.59, 1.5);
  },

  heart(g) {
    const heart = part(g, flat(s => { s.moveTo(0, -0.55); s.bezierCurveTo(-1.05, 0.1, -0.62, 0.86, 0, 0.36); s.bezierCurveTo(0.62, 0.86, 1.05, 0.1, 0, -0.55); }, 0.22, 0.12), paint(RED), 0, 1.6, 1.3);
    const n = 41, bars = many(g, rbox(0.1, 1, 0.1, 0.045), WHITE, n);
    return t => {
      heart.scale.setScalar(0.74 * (1 + max(0, sin(t * 5.2)) * 0.13)); heart.rotation.y = sin(t * 1.1) * 0.35;
      for (let i = 0; i < n; i++) {                        // a rolling day of glucose readings
        const a = -1.9 + i / (n - 1) * 3.8, u = i * 0.17 - t * 0.7, h = 0.28 + 0.3 * max(0, sin(u)) ** 3 + 0.16 * (1 + sin(u * 2.3 + 1));
        bars.put(i, sin(a) * 2.3, h / 2 + 0.02, cos(a) * 2.3, 1, h, 1, 0, a);
      }
      bars.instanceMatrix.needsUpdate = true;
    };
  },

  molecule(g) {                                            // caffeine
    const m = new THREE.Group(); g.add(m);
    const on = (deg, r, x = 0) => [x + r * cos(deg * PI / 180), r * sin(deg * PI / 180), 0], P = 0.777;
    const at = {c4: on(-30, 0.5), c5: on(30, 0.5), c6: on(90, 0.5), n1: on(150, 0.5), c2: on(210, 0.5), n3: on(270, 0.5), n7: on(72, 0.425, P), c8: on(0, 0.425, P), n9: on(-72, 0.425, P), o6: on(90, 1), o2: on(210, 1), m1: on(150, 1.02), m3: on(270, 1.02), m7: on(72, 0.93, P)};
    const color = {c: INK, n: BLUE, o: RED, m: WHITE};
    for (const [k, p] of Object.entries(at)) part(m, ball(k[0] === "c" ? 0.13 : 0.16), paint(color[k[0]]), ...p);
    for (const b of "c4-c5 c5-c6 c6-n1 n1-c2 c2-n3 n3-c4 c5-n7 n7-c8 c8-n9 n9-c4 c6-o6 c2-o2 n1-m1 n3-m3 n7-m7".split(" ")) { const [a, z] = b.split("-"); stretch(part(m, tube(0.05, 1, 0.05, 12), paint("#e9e2da")), at[a], at[z]); }
    m.scale.setScalar(0.92);
    const pills = [[2.5, 1.35, 0.7, RED], [2.35, 4.45, -0.2, YELLOW], [-1.75, 4.3, 0.1, BLUE]].map(([x, y, z, c]) => {
      const p = new THREE.Group(); p.position.set(x, y, z); g.add(p);
      part(p, tube(0.15, 0.22), paint(WHITE), 0, -0.11); part(p, ball(0.15), paint(WHITE), 0, -0.22); part(p, tube(0.15, 0.22), paint(c), 0, 0.11); part(p, ball(0.15), paint(c), 0, 0.22);
      return p;
    });
    return t => { m.position.set(1.95, 3.1 + sin(t * 1.6) * 0.1, 0.75); m.rotation.set(sin(t * 0.7) * 0.25, sin(t * 0.8) * 0.75, t * 0.25); pills.forEach((p, i) => p.rotation.set(t * 0.6 + i, t * 0.4, i)); };
  },

  crowd(g, hand) {
    const rows = [[2.1, 7], [2.7, 9]], total = rows.reduce((s, r) => s + r[1], 0);
    const seat = many(g, rbox(0.34, 0.1, 0.32, 0.045), RED, total), back = many(g, rbox(0.34, 0.42, 0.09, 0.04), RED, total), leg = many(g, tube(0.035, 0.2), INK, total);
    const horn = new THREE.Group(); hand.add(horn); horn.position.set(0, 0.12, 0.12);
    part(horn, new THREE.CylinderGeometry(0.16, 0.44, 0.72, 40, 1, true), paint(WHITE, {side: THREE.DoubleSide}), 0, 0, 0.4, -QUARTER);
    part(horn, ring(0.44, 0.035), paint(RED), 0, 0, 0.76); part(horn, tube(0.17, 0.2), paint(RED), 0, 0, -0.03, QUARTER);
    return t => {
      let i = 0;
      rows.forEach(([r, n], k) => { for (let j = 0; j < n; j++, i++) {
        const a = (j / (n - 1) - 0.5) * 2, x = sin(a) * r, z = cos(a) * r, y = max(0, sin(t * 3 - a * 2.2 - k * 0.5)) ** 6 * 0.2;
        seat.put(i, x, 0.24 + y, z, 1, 1, 1, 0, a); back.put(i, x + sin(a) * 0.15, 0.46 + y, z + cos(a) * 0.15, 1, 1, 1, 0, a); leg.put(i, x, 0.1 + y, z);
      } });
      for (const m of [seat, back, leg]) m.instanceMatrix.needsUpdate = true;
      horn.rotation.set(-0.25, -0.35 + sin(t * 1.5) * 0.3, 0);
    };
  },

  graph(g) {
    const n = 22, spots = Array.from({length: n}, (_, i) => { const y = 1 - (i + 0.5) / n * 1.7, r = Math.sqrt(1 - y * y * 0.6), a = i * 2.4; 
      const x = cos(a) * r * 2.35, z = sin(a) * r * 1.5 + 0.1;
      return [z > 0.2 && abs(x) < 1.5 ? 1.5 * Math.sign(x) + x * 0.3 : x, 2.75 + y * 1.75, z];                            // keep the face clear
    });
    const colors = [INK, WHITE, RED, YELLOW, BLUE];
    const nodes = spots.map((p, i) => part(g, ball(0.1 + (i * 7 % 5) * 0.028, 24), paint(colors[i % 5]), ...p));
    const near = i => spots.map((p, j) => [Math.hypot(...p.map((v, k) => v - spots[i][k])), j]).filter(x => x[1] !== i).sort((a, b) => a[0] - b[0]);
    const links = new Set(); spots.forEach((_, i) => near(i).slice(0, 3).forEach(([, j]) => links.add(i < j ? `${i}-${j}` : `${j}-${i}`)));
    for (const l of links) { const [a, b] = l.split("-"); stretch(part(g, tube(0.016, 1, 0.016, 8), paint(WHITE)), spots[a], spots[b]); }
    const path = [0]; while (path.length < 9) path.push(near(path.at(-1)).slice(0, 3).map(x => x[1]).find(j => !path.slice(-3).includes(j)) ?? 0);   // hop from neighbour to neighbour
    const runner = part(g, ball(0.15), paint(ORANGE, {emissive: ORANGE, emissiveIntensity: 0.6})), halo = part(g, ring(0.27, 0.025), paint(ORANGE)), p = [0, 0, 0];
    return t => {
      const s = (t * 0.8) % (path.length - 1), i = Math.floor(s), f = THREE.MathUtils.smoothstep(s - i, 0.35, 1), a = spots[path[i]], b = spots[path[i + 1]];
      for (let k = 0; k < 3; k++) p[k] = a[k] + (b[k] - a[k]) * f;
      runner.position.set(...p); halo.position.set(...p); halo.scale.setScalar(1 + sin(t * 6) * 0.15);
      nodes.forEach((m, k) => m.scale.setScalar(k === path[i] || k === path[i + 1] ? 1.4 : 1));
      return p;
    };
  },

  memory(g, _, head) {
    const stack = new THREE.Group(); head.add(stack);
    const discs = [ORANGE, WHITE, MINT, YELLOW].map((c, i) => { const d = part(stack, tube(0.78 - i * 0.06, 0.13), paint(c)); part(d, ring(0.5 - i * 0.05, 0.03), paint(INK), 0, 0.07, 0, QUARTER); return d; });
    const bits = many(stack, rbox(0.13, 0.13, 0.13, 0.03), LILAC, 14);
    return t => {
      discs.forEach((d, i) => { d.position.y = 0.95 + i * 0.3 + sin(t * 1.8 - i * 0.7) * 0.07; d.rotation.y = t * (i % 2 ? -0.7 : 0.7); });
      for (let i = 0; i < 14; i++) { const u = (t * 0.22 + i / 14) % 1, a = i * 2.4 + t * 0.5; bits.put(i, cos(a) * (1.7 - u * 1.4), 2.3 - u * 1.6, sin(a) * (1.7 - u * 1.4) * 0.8, sin(u * PI), undefined, undefined, t + i, t * 0.7); }
      bits.instanceMatrix.needsUpdate = true;
    };
  },

  voice(g, hand) {
    const n = 48, bars = many(g, rbox(0.12, 1, 0.12, 0.055), WHITE, n);
    const mic = new THREE.Group(); hand.add(mic); mic.position.set(-0.02, 0.1, 0.1); mic.rotation.set(-0.35, 0, 0.35);
    part(mic, tube(0.1, 0.62, 0.075), paint(INK), 0, -0.05); part(mic, ball(0.2), paint("#cfc7c1", {roughness: 0.5, metalness: 0.6}), 0, 0.36); part(mic, ring(0.16, 0.03), paint(ORANGE), 0, 0.25, 0, QUARTER);
    return t => {
      for (let i = 0; i < n; i++) { const a = i / n * PI * 2, h = 0.18 + 0.75 * abs(sin(t * 4 + i * 0.9) * cos(t * 2.3 - i * 0.35)), r = 1.72 + h / 2; bars.put(i, cos(a) * r, 3.05 + sin(a) * r * 0.93, -0.8, 1, h, 1, 0, 0, a - QUARTER); }
      bars.instanceMatrix.needsUpdate = true;
    };
  },

  table(g, hand) {
    const matte = {roughness: 0.75, clearcoat: 0}, board = new THREE.Group(); board.position.set(0, 1.12, 1.5); board.rotation.x = -0.32; g.add(board);
    part(board, rbox(2.9, 1.55, 0.12, 0.06), paint(INK, matte), 0, 0, -0.08);
    const cells = [];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) cells.push(part(board, rbox(0.62, 0.27, 0.1, 0.045), paint(r ? WHITE : BLUE, matte), -1.02 + c * 0.68, 0.53 - r * 0.35, 0.03));
    const glass = new THREE.Group(); hand.add(glass); glass.position.set(0, 0.1, 0.16);
    part(glass, tube(0.06, 0.55), paint(RED), 0, 0.05); part(glass, ring(0.36, 0.055), paint(RED), 0, 0.68);
    part(glass, tube(0.35, 0.02), new THREE.MeshPhysicalMaterial({color: "#dff3ff", transparent: true, opacity: 0.35, roughness: 0.05}), 0, 0.68, 0, QUARTER).castShadow = false;
    const hot = new THREE.Color(ORANGE), cold = new THREE.Color(WHITE);
    return t => {
      const row = 1 + Math.floor(t * 0.55) % 3, x = sin(t * 1.7);
      cells.forEach((m, i) => { const on = Math.floor(i / 4) === row; if (i > 3) m.material.color.lerp(on ? hot : cold, 0.14); m.position.z += ((on ? 0.12 : 0.03) - m.position.z) * 0.15; });
      return [0.35 + x * 0.75, 1.28 - row * 0.3, 2.05];
    };
  },

  juggle(g) {
    const balls = [RED, BLUE, YELLOW, WHITE, MINT, LILAC].map(c => part(g, ball(0.24), paint(c)));
    return t => {
      let top = [0, 0, 0];
      balls.forEach((b, i) => {
        const u = (t * 0.42 + i / balls.length) % 1, high = u < 0.72, k = high ? u / 0.72 : (u - 0.72) / 0.28;
        const p = high ? [1.15 - 2.3 * k, 1.95 + 4 * k * (1 - k) * 2.95, 1.15] : [-1.15 + 2.3 * k, 1.95 - sin(k * PI) * 0.35, 1.4];
        b.position.set(...p); if (p[1] > top[1]) top = p;
      });
      return top;
    };
  },

  shield(g, hand) {
    const s = part(hand, flat(c => { c.moveTo(0, 0.95); c.quadraticCurveTo(0.4, 0.72, 0.78, 0.68); c.quadraticCurveTo(0.82, -0.45, 0, -0.98); c.quadraticCurveTo(-0.82, -0.45, -0.78, 0.68); c.quadraticCurveTo(-0.4, 0.72, 0, 0.95); }, 0.12, 0.07), paint(BLUE), 0, 0.05, 0.32);
    part(s, flat(c => { c.moveTo(-0.34, 0.02); c.lineTo(-0.2, 0.15); c.lineTo(-0.06, 0.01); c.lineTo(0.26, 0.34); c.lineTo(0.4, 0.2); c.lineTo(-0.06, -0.27); c.closePath(); }, 0.06, 0.02), paint(WHITE), 0, 0.03, 0.17);
    const shots = many(g, ball(0.13, 20), RED, 5);
    return (t, mood) => {
      s.scale.setScalar(mood === "block" ? 1 : mood === "redact" ? 0.001 : 0.62); s.rotation.y = sin(t * 0.9) * 0.12;
      for (let i = 0; i < 5; i++) {                        // blocked messages bounce off
        const u = (t * 0.75 + i / 5) % 1, out = u > 0.5, k = out ? (u - 0.5) * 2 : u * 2, a = (i - 2) * 0.5;
        const size = mood === "block" ? sin(u * PI) ** 0.5 : 0;
        shots.put(i, out ? 0.4 + a * 2.6 * k : 0.4 + a * (1 - k), 1.9 + (out ? k * (1.6 - i % 2) : (1 - k) * 0.6), out ? 2.2 + k * 1.2 : 5 - k * 2.8, size);
      }
      shots.instanceMatrix.needsUpdate = true;
    };
  },

  party(g) {
    const n = 110, sets = [WHITE, YELLOW, BLUE, INK].map(c => many(g, rbox(0.16, 0.1, 0.025, 0.01), c, n / 4 | 0));
    return t => sets.forEach((m, k) => {
      for (let i = 0; i < m.count; i++) { const s = i * 4 + k, u = (t * (0.13 + s % 7 * 0.012) + s * 0.618) % 1, a = s * 2.4; m.put(i, cos(a) * (1.3 + s % 9 * 0.24) + sin(t + s) * 0.15, 6 - u * 6.2, sin(a) * 1.8, 1, 1, 1, t * 2 + s, t + s, t * 1.4); }
      m.instanceMatrix.needsUpdate = true;
    });
  }
};
