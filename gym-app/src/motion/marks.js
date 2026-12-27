import {add, dot, mix, solve, sub, unit} from "./body.js";
import {poseAt, posesOf} from "./frame.js";

// What is drawn over the picture: the way of the bar, the angle of a joint, the line of the body, the mistake and the names of the muscles.
const FONT = "'SN Pro Variable', sans-serif";
const RIGHT = "75,224,131";
const WRONG = "255,120,100";
const WAY = "255,207,51";

// The point whose way is shown: the end of the bar nearest to the camera, a hand, or a joint.
function guideOf(move, joints, at, out) {
  const discs = (move.props?.(joints, at) ?? []).filter(prop => prop.disc);
  if (discs.length) return discs.reduce((best, prop) => dot(prop.disc, out) > dot(best.disc, out) ? prop : best).disc;
  if (move.trail === "hands" || /R$/.test(move.trail) && dot(joints.right, out) < 0 && Math.abs(joints[move.trail][1] - joints[move.trail.replace(/R$/, "L")][1]) < 2) return joints[move.trail === "hands" ? dot(joints.handR, out) > dot(joints.handL, out) ? "handR" : "handL" : move.trail.replace(/R$/, "L")];
  return joints[move.trail];
}

const ways = new WeakMap();
function wayOf(move, share, out, size) {
  const key = `${share > 0.5}|${dot([0, 0, 1], out) > 0}|${size.shoulder}`;
  const known = ways.get(move) ?? new Map();
  ways.set(move, known);
  if (!known.has(key)) {
    const poses = posesOf(move, share > 0.5 ? 1 : 0);
    known.set(key, Array.from({length: 33}, (_, i) => guideOf(move, solve(poseAt(poses, i / 32), size), i / 32, out)));
  }
  return known.get(key);
}

// The way the bar or the body travels. The part already done is bright, a light runs along it.
export function drawWay(ctx, place, move, {at, wrong, out, size, share = 1}) {
  const color = wrong > 0.5 ? WRONG : WAY;
  const points = wayOf(move, wrong, out, size).map(place);
  const long = points.reduce((sum, point, i) => i ? sum + Math.hypot(point[0] - points[i - 1][0], point[1] - points[i - 1][1]) : 0, 0);
  if (long < 14) return;
  ctx.save();
  ctx.lineCap = ctx.lineJoin = "round";
  const trace = (from, to) => {
    ctx.beginPath();
    points.forEach(([x, y], i) => { if (i / 32 >= from && i / 32 <= to) ctx.lineTo(x, y); });
  };
  ctx.globalAlpha = share;
  ctx.strokeStyle = `rgba(${color},.34)`;
  ctx.lineWidth = 2;
  ctx.setLineDash([1, 7]);
  trace(0, 1);
  ctx.stroke();
  ctx.setLineDash([]);
  const [i, rest] = [Math.min(31, Math.floor(at * 32)), Math.min(1, at * 32 - Math.min(31, Math.floor(at * 32)))];
  const here = [0, 1].map(axis => points[i][axis] + (points[i + 1][axis] - points[i][axis]) * rest);
  ctx.strokeStyle = `rgba(${color},.95)`;
  ctx.lineWidth = 3;
  trace(0, at);
  ctx.lineTo(...here);
  ctx.stroke();
  // Where the rep ends.
  const [end, before] = [points[32], points[29]];
  const turn = Math.atan2(end[1] - before[1], end[0] - before[0]);
  ctx.fillStyle = `rgba(${color},${at > 0.97 ? 0 : 0.75})`;
  ctx.beginPath();
  for (const [far, wide] of [[7, 0], [-3, 5], [-3, -5]]) ctx.lineTo(end[0] + Math.cos(turn) * far - Math.sin(turn) * wide, end[1] + Math.sin(turn) * far + Math.cos(turn) * wide);
  ctx.fill();
  const glow = ctx.createRadialGradient(...here, 0, ...here, 15);
  glow.addColorStop(0, `rgba(${color},.9)`);
  glow.addColorStop(0.3, `rgba(${color},.35)`);
  glow.addColorStop(1, `rgba(${color},0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(here[0] - 15, here[1] - 15, 30, 30);
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(...here, 3.4, 0, 7);
  ctx.fill();
  ctx.restore();
}

const angleAt = (a, b, c) => Math.acos(Math.max(-1, Math.min(1, dot(unit(sub(a, b)), unit(sub(c, b)))))) * 180 / Math.PI;
const JOINTS = {
  knee: s => [`hip${s}`, `knee${s}`, `ankle${s}`], elbow: s => [`shoulder${s}`, `elbow${s}`, `hand${s}`],
  hip: s => [`shoulder${s}`, `hip${s}`, `knee${s}`], shoulder: s => [`hip${s}`, `shoulder${s}`, `elbow${s}`]
};
// Which joint tells the most about an exercise.
const TELLS = {quads: ["knee"], glutes: ["hip", "knee"], hams: ["hip", "knee"], calves: [], chest: ["elbow", "shoulder"], triceps: ["elbow"], biceps: ["elbow"], shoulders: ["shoulder", "elbow"], back: ["elbow", "shoulder"], abs: ["hip"]};

const measured = new WeakMap();
// The joint to watch: its three points and its angles at both ends of the rep. Nothing when no joint moves enough.
export function jointOf(move) {
  if (measured.has(move)) return measured.get(move);
  const poses = posesOf(move);
  const [first, last] = [solve(poseAt(poses, 0)), solve(poseAt(poses, move.hold ? 0 : 1))];
  const found = (move.joint ? [move.joint] : TELLS[move.work[0]] ?? []).flatMap(name => ["R", "L"].map(side => {
    const three = JOINTS[name](side);
    const [from, to] = [first, last].map(joints => angleAt(...three.map(part => joints[part])));
    return {name, side, three, from, to, change: Math.abs(to - from)};
  }));
  const most = found.length ? found.reduce((a, b) => b.change > a.change + 4 ? b : a) : null;
  // The camera stands on the right, so that side is shown whenever it moves enough.
  const right = most && most.side === "L" ? found.find(one => one.name === most.name && one.side === "R" && one.change > 24) ?? most : most;
  const best = most && (most.change > 24 || move.hold && move.joint) ? {...right, twin: found.some(one => one.name === right.name && one.side !== right.side && Math.abs(one.change - right.change) < 4)} : null;
  measured.set(move, best);
  return best;
}

// An arc between two limbs with its angle. It turns green where the rep should end.
export function drawAngle(ctx, place, move, joints, {at, share, out, scale, wide, high}) {
  const watch = jointOf(move);
  if (!watch || share <= 0.01) return;
  const near = watch.twin && dot(joints.right, out) < 0 ? "L" : watch.twin ? "R" : watch.side;
  const [a, b, c] = JOINTS[watch.name](near).map(part => joints[part]);
  const [one, two] = [unit(sub(a, b)), unit(sub(c, b))];
  const angle = angleAt(a, b, c);
  const reach = Math.max(9, 26 / scale);
  const turned = t => {
    const whole = angle * Math.PI / 180;
    const k = Math.sin(whole) || 1;
    return add([0, 0, 0].map((_, i) => one[i] * Math.sin((1 - t) * whole) / k), two, Math.sin(t * whole) / k);
  };
  const done = !move.hold && at > 0.94 || move.hold;
  const color = done ? RIGHT : "255,255,255";
  const arc = Array.from({length: 17}, (_, i) => place(add(b, turned(i / 16 * share), reach)));
  const [x, y] = place(b);
  ctx.save();
  ctx.globalAlpha = share;
  ctx.fillStyle = `rgba(${color},.24)`;
  ctx.beginPath();
  ctx.moveTo(x, y);
  arc.forEach(point => ctx.lineTo(point[0], point[1]));
  ctx.fill();
  ctx.strokeStyle = `rgba(${color},1)`;
  ctx.lineWidth = 2.6;
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.beginPath();
  arc.forEach(point => ctx.lineTo(point[0], point[1]));
  ctx.stroke();
  // The number stands outside the arc and never on it, also when the arc is seen from its edge.
  const text = move.hold && watch.name === "hip" ? "Straight" : `${Math.round(angle / 5) * 5}°`;
  ctx.font = `800 19px ${FONT}`;
  const room = ctx.measureText(text).width / 2 + 10;
  const long = Math.hypot(arc[8][0] - x, arc[8][1] - y);
  const [wayX, wayY] = long > 7 ? [(arc[8][0] - x) / long, (arc[8][1] - y) / long] : [0, 1];
  const away = Math.min(Math.abs(wayX) > 0.01 ? (room + 6) / Math.abs(wayX) : 99, Math.abs(wayY) > 0.01 ? 21 / Math.abs(wayY) : 99);
  let [tx, ty] = [arc[8][0] + wayX * away, arc[8][1] + wayY * away];
  [tx, ty] = [Math.max(room, Math.min(wide - room, tx)), Math.max(18, Math.min(high - 18, ty))];
  ctx.fillStyle = done ? `rgba(20,92,50,.92)` : "rgba(12,13,16,.78)";
  ctx.beginPath();
  ctx.roundRect(tx - room, ty - 14, room * 2, 28, 14);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, tx, ty + 1);
  ctx.restore();
}

// Where a mistake is seen. The skin of the back lies behind the middle of the spine.
export function faultOf({wrong: {spot}}, joints) {
  if (spot === "back") return add(add(mix(mix(joints.pelvis, joints.chest, 0.5), joints.waist, 0.6), joints.front, -4), joints.frontLow, -4);
  return spot === "hips" ? joints.pelvis : joints[spot];
}

// The line of the body that a mistake bends, from joint to joint.
const back = joints => [[joints.pelvis, joints.frontLow], [joints.waist, unit(add(joints.frontLow, joints.front))], [joints.chest, joints.front]].map(([point, front]) => add(point, front, -10));
const LINES = {
  back, hips: (joints, s) => [joints.chest, joints.pelvis, joints[`knee${s}`]], kneeR: j => [j.hipR, j.kneeR, j.ankleR], elbowR: j => [j.shoulderR, j.elbowR, j.handR],
  shoulderR: j => [j.chest, j.shoulderR, j.elbowR], ankleR: j => [j.kneeR, j.ankleR, add(j.ankleR, j.toeWayR, 14)], handR: j => [j.elbowR, j.handR], skull: j => [j.chest, add(j.chest, j.up, 9), j.skull]
};

function curve(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  if (points.length === 2) ctx.lineTo(...points[1]);
  else {
    const [a, b, c] = points;
    // Through the middle point, not only near it.
    ctx.quadraticCurveTo(2 * b[0] - (a[0] + c[0]) / 2, 2 * b[1] - (a[1] + c[1]) / 2, ...c);
  }
}

// The bent line in red, the right one in green, and an arrow that says where to go.
export function drawFault(ctx, place, move, joints, right, {share, seconds, out}) {
  const {spot} = move.wrong;
  const near = dot(joints.right, out) < 0 ? "L" : "R";
  // Of two alike sides the one near the camera is shown.
  const side = spot.endsWith("R") && near === "L" && Math.abs(joints[spot][1] - joints[spot.replace(/R$/, "L")][1]) < 3 && !move.a.footL && !move.a.handL && !move.a.legL ? "L" : "R";
  const swapped = from => side === "R" ? from : Object.fromEntries(Object.entries(from).map(([key, value]) => [key.endsWith("L") ? key.replace(/L$/, "R") : key.endsWith("R") ? key.replace(/R$/, "L") : key, value]));
  const [bad, good] = [joints, right].map(one => LINES[spot](swapped(one), near).map(point => place(point).slice(0, 2)));
  ctx.save();
  ctx.lineCap = ctx.lineJoin = "round";
  const round = spot === "back" || spot === "skull";
  const trace = points => {
    if (round) return curve(ctx, points);
    ctx.beginPath();
    points.forEach(point => ctx.lineTo(...point));
  };
  for (const [points, color, wide] of [[good, RIGHT, 4], [bad, WRONG, 5]]) {
    ctx.globalAlpha = share;
    trace(points);
    ctx.strokeStyle = "rgba(0,0,0,.42)";
    ctx.lineWidth = wide + 3.5;
    ctx.stroke();
    ctx.strokeStyle = `rgba(${color},1)`;
    ctx.lineWidth = wide;
    ctx.stroke();
    if (round) continue;
    for (const [x, y] of points) {
      ctx.fillStyle = `rgba(${color},1)`;
      ctx.beginPath();
      ctx.arc(x, y, wide * 0.95, 0, 7);
      ctx.fill();
    }
  }
  const middle = points => points[1];
  let [from, to] = [middle(bad), middle(good)];
  const far = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const beat = (seconds * 0.8) % 1;
  if (far > 6) {
    // From where the body is to where it belongs. A short way is shown by a push from behind.
    const turn = Math.atan2(to[1] - from[1], to[0] - from[0]);
    const [start, long] = far > 34 ? [9, far - 11] : [-42, 34];
    from = [from[0] + Math.cos(turn) * start, from[1] + Math.sin(turn) * start];
    ctx.translate(...from);
    ctx.rotate(turn);
    ctx.strokeStyle = ctx.fillStyle = "#fff";
    ctx.lineWidth = 3.4;
    ctx.globalAlpha = share * Math.min(1, 1.6 - beat);
    const tip = Math.max(8, (long - 4) * Math.min(1, 0.35 + beat));
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(tip - 6, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(tip + 3, 0);
    ctx.lineTo(tip - 8, -7);
    ctx.lineTo(tip - 8, 7);
    ctx.fill();
  }
  ctx.restore();
  const [x, y] = middle(bad);
  for (const [r, wide, alpha] of [[13 + beat * 24, 2.4, 0.8 * (1 - beat)]]) {
    ctx.lineWidth = wide;
    ctx.strokeStyle = `rgba(255,214,60,${alpha * share})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    ctx.stroke();
  }
}

// The names of the working muscles beside the body, each with a line that grows out of it. `body` are points a name should not cover.
// `kept` remembers where the names stood in the picture before: a name stays on its side as long as it can and never jumps.
export function drawNames(ctx, width, height, {share, wide, body, top = 26, tools = 170, bottom = 24, kept = {}, step = 1}, list) {
  ctx.font = `650 16px ${FONT}`;
  ctx.textBaseline = "middle";
  const least = {left: top, right: top};
  const count = {left: 0, right: 0};
  const above = (a, b) => kept[a.muscle] && kept[b.muscle] && Math.abs(a.at[1] - b.at[1]) < 14 ? kept[a.muscle].line - kept[b.muscle].line : a.at[1] - b.at[1];
  const placed = list.sort(above).map(({muscle, point, text, helps, at: [x, y]}) => {
    const long = ctx.measureText(text).width;
    const spot = side => {
      const line = Math.min(height - bottom, wide ? least[side] : Math.max(least[side], y - 14));
      const left = side === "left" ? 16 : width - (line < tools ? 72 : 16) - long;
      const covered = body.filter(([px, py]) => px > left - 16 && px < left + long + 16 && Math.abs(py - line) < 24).length;
      return {side, line, left, covered};
    };
    // Above a lying body there is room on the left, beside a standing one on both sides.
    const before = kept[muscle]?.side;
    const near = before ?? (wide || x < width / 2 ? "left" : "right");
    const [first, second] = near === "left" ? [spot("left"), spot("right")] : [spot("right"), spot("left")];
    const full = !wide && count[first.side] > count[second.side] + 1;
    const best = second.covered < first.covered - (before ? 3 : 0) || !before && full && second.covered <= first.covered ? second : first;
    count[best.side] += 1;
    least[best.side] = best.line + 30;
    return {...best, muscle, point, text, helps, long, x, y};
  });
  // Two lines never cross: the point further left gets the name on the left.
  for (const a of placed) for (const b of placed) {
    if (a.side !== "left" || b.side !== "right" || a.x <= b.x + (kept[a.muscle] ? 40 : 0) || Math.abs(a.line - b.line) > 40) continue;
    const [first, second] = [{side: b.side, line: b.line, left: b.left + b.long - a.long}, {side: a.side, line: a.line, left: a.left}];
    Object.assign(a, first);
    Object.assign(b, second);
  }
  const glide = Math.min(1, step * 7);
  for (const one of placed) {
    const old = kept[one.muscle];
    if (old) for (const key of ["left", "line"]) if (Math.abs(one[key] - old[key]) > 0.5) one[key] = old[key] + (one[key] - old[key]) * glide;
    kept[one.muscle] = {point: one.point, side: one.side, left: one.left, line: one.line, moving: Boolean(old) && (old.left !== one.left || old.line !== one.line)};
  }
  let turn = 0;
  for (const {text, helps, long, x, y, side, line, left} of placed) {
    const part = Math.min(1, Math.max(0, share * (1 + list.length * 0.22) - turn * 0.22));
    turn += 1;
    const from = side === "left" ? left + long + 8 : left - 8;
    const reach = 1 - (1 - part) ** 3;
    ctx.globalAlpha = Math.min(1, part * 2);
    ctx.strokeStyle = "rgba(255,255,255,.75)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (from - x) * reach, y + (line - y) * reach);
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(x, y, 5 * reach, 0, 7);
    ctx.fill();
    ctx.fillStyle = helps ? "#ffa53a" : "#ff4a35";
    ctx.beginPath();
    ctx.arc(x, y, 3 * reach, 0, 7);
    ctx.fill();
    // Dark letters behind keep a name readable when it touches the body.
    ctx.globalAlpha = Math.max(0, part * 2 - 1);
    ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(14,15,19,.72)";
    ctx.lineWidth = 5;
    ctx.strokeText(text, left, line);
    ctx.fillStyle = "#fff";
    ctx.fillText(text, left, line);
    ctx.globalAlpha = 1;
  }
}
