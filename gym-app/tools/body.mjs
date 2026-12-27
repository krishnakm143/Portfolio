// Builds public/man/body.bin and public/woman/body.bin with their pictures: the people that show every exercise, from the MakeHuman base mesh and shapes.
// Those files are CC0 (public domain): https://github.com/makehumancommunity/makehuman
// Run: node tools/body.mjs <folder of a makehuman checkout> [man|woman]   (needs ffmpeg for the pictures)
import {mkdirSync, writeFileSync} from "node:fs";
import {boneOf, bones, clamp, cross, faces, flats, makeFigure, minus, neighbours, normalsOf, plus, ramp, share, SIDES, size, smooth, times, unit, weights} from "./body/mesh.mjs";
import {FIGURES} from "./body/figures.mjs";
import {heightOf, studyMuscles} from "./body/muscles.mjs";
import {drawColours, drawRelief} from "./body/pictures.mjs";
import {wornBy} from "./body/clothes.mjs";
import {growHair, makeKnot} from "./body/hair.mjs";
import {makeShoes} from "./body/shoes.mjs";

const EYES = ["helper-l-eye", "helper-r-eye"];
const LASHES = ["helper-l-eyelashes-2", "helper-r-eyelashes-2"];
// What a point belongs to, as the app reads it.
const KIND = {skin: 0, shoe: 102, strand: 153, lash: 204, eye: 255};
const {tall} = makeFigure(FIGURES.man.mixed);

function build(name) {
  const {mixed, look, relief} = FIGURES[name];
  const woman = name === "woman";
  const {points, joints} = makeFigure(mixed, tall);

  // The body, the eyes and the lashes. Quads become two triangles.
  const used = new Map();
  const [index, corners] = [[], []];
  const quads = [...faces.body, ...EYES.flatMap(part => faces[part]), ...LASHES.flatMap(part => faces[part])];
  for (const face of quads) for (const three of face.length > 3 ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 2]]) {
    for (const k of three) {
      const [point, corner] = face[k];
      index.push(used.get(point) ?? (used.set(point, used.size), used.size - 1));
      corners.push(corner);
    }
  }
  const order = [...used.keys()];
  const countOf = list => new Set(list.flatMap(part => faces[part]).flat().map(([point]) => point)).size;
  const [skinCount, eyeCount] = [countOf(["body"]), countOf(EYES)];
  let place = order.map(point => points[point]);
  const near = neighbours(place.length, index);
  let way = normalsOf(place, index);
  const kindOf = at => at < skinCount ? "skin" : at < skinCount + eyeCount ? "eye" : "lash";

  const study = studyMuscles({order, place, near, way, joints});
  const {names, masks, fibres, parts} = study;
  const bare = {order, place, way, near, ...study};
  const worn = place.map(() => -9);
  wornBy(woman, bare).forEach((value, i) => { if (i < skinCount) worn[i] = value; });
  // Sports clothes press flat and span the hollows.
  {
    const [flat, round] = [smooth(place, near, 60), smooth(place, near, 5)];
    const press = smooth(worn.map(value => ramp(value, -0.4, 2.6)), near, 6);
    place = place.map((spot, i) => {
      const part = 0.96 * press[i];
      if (part < 0.01) return spot;
      const [, high] = study.trunkOf(spot);
      return plus(spot, minus(high > 34 ? flat[i] : round[i], spot), high > 34 ? part : part * (1 - ramp(Math.abs(high - 8), 8, 18)));
    });
  }
  // A firm sports top makes one even front. The mesh is much finer in some places, so the mean goes by surface and distance.
  if (woman) {
    const big = place.map(() => 0);
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map(k => place[index[i + k]]);
      for (let k = 0; k < 3; k++) big[index[i + k]] += size(cross(minus(b, a), minus(c, a))) / 6;
    }
    const front = place.map((spot, i) => i < skinCount && way[i][0] > 0.05 && study.trunkOf(spot)[1] > 26 && study.trunkOf(spot)[1] < 74 && share(order[i], ["foreAR", "foreAL", "handR", "handL"]) < 0.1 ? i : -1).filter(i => i >= 0);
    const even = smooth(worn.map((value, i) => ramp(value, -1.2, 2.4) * ramp(way[i][0], 0, 0.5) * (i < skinCount && study.trunkOf(place[i])[1] > 30 ? 1 : 0)), near, 4);
    const old = place;
    place = place.map((spot, i) => {
      if (even[i] < 0.01) return spot;
      let [sum, deep] = [0, 0];
      for (const other of front) {
        const [y, z] = [old[other][1] - spot[1], old[other][2] - spot[2]];
        const much = big[other] * Math.exp(-(y * y + z * z) / (2 * 3.4 * 3.4));
        sum += much;
        deep += much * old[other][0];
      }
      return [spot[0] + (deep / sum - spot[0]) * even[i], spot[1], spot[2]];
    });
  }
  way = normalsOf(place, index);
  place = place.map((spot, i) => plus(spot, way[i], 0.34 * ramp(worn[i], -0.15, 0.75)));
  way = normalsOf(place, index);

  // Light that reaches a point: every other point takes a little of its sky away.
  const area = place.map(() => 0);
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [place[index[i]], place[index[i + 1]], place[index[i + 2]]];
    for (let k = 0; k < 3; k++) area[index[i + k]] += size(cross(minus(b, a), minus(c, a))) / 6;
  }
  const shade = place.map(([x, y, z], at) => {
    const [nx, ny, nz] = way[at];
    let dark = 0;
    for (let other = 0; other < skinCount; other++) {
      const [dx, dy, dz] = [place[other][0] - x, place[other][1] - y, place[other][2] - z];
      const far = dx * dx + dy * dy + dz * dz;
      if (far < 0.3 || far > 700) continue;
      const long = Math.sqrt(far);
      const seen = (dx * nx + dy * ny + dz * nz) / long;
      if (seen < 0.05) continue;
      const facing = -(dx * way[other][0] + dy * way[other][1] + dz * way[other][2]) / long;
      if (facing > 0) dark += seen * facing * area[other] / (Math.PI * far + area[other]);
    }
    return Math.exp(-dark * 1.5);
  });
  const [fine, wide] = [smooth(place, near, 3), smooth(place, near, 9)];
  const ridge = smooth(place.map((spot, at) => spot.reduce((sum, value, axis) => sum + ((value - fine[at][axis]) * 1.4 + (value - wide[at][axis]) * 0.35) * way[at][axis], 0)), near, 1);
  const light = smooth(shade, near, 1).map((value, at) => clamp(value * 0.86 + ridge[at] * 0.35));

  const eyeAt = place.slice(skinCount, skinCount + eyeCount).filter(([, , z]) => z > 0);
  const eye = [0, 1, 2].map(axis => eyeAt.reduce((sum, spot) => sum + spot[axis], 0) / eyeAt.length);
  const hair = growHair({order, place, near, way, share, eye, headAt: joints.head}, woman);

  const folder = new URL(`../public/${name}/`, import.meta.url).pathname;
  mkdirSync(folder, {recursive: true});
  const skin = {index, corners, skinCount};
  // "shape" as the last word leaves the pictures as they are.
  if (process.argv[4] !== "shape") {
    drawRelief(skin, {place, way, parts, worn}, heightOf(study, relief), `${folder}relief.webp`);
    drawColours(skin, {order, place, way, joints, share, eye, hair}, look, `${folder}skin.webp`);
  }

  // A point on a seam of the pictures is stored once for each side of the seam.
  const isFoot = place.map((_, at) => at < skinCount ? share(order[at], ["footR", "footL", "toeR", "toeL"]) : 0);
  const inShoe = at => isFoot[at] > 0.4 && place[at][1] < joints.ankleR[1] - 1.6;
  const hidden = at => at < skinCount && inShoe(at);
  const all = [];
  const twins = new Map();
  const rows = [];
  const add = row => rows.push(row) - 1;
  const floor = Math.min(...place.map(([, y]) => y));
  const rowOf = (at, corner) => {
    const key = `${at}/${corner}`;
    if (!twins.has(key)) {
      const kind = kindOf(at);
      const strand = kind === "eye" ? [Math.abs(place[at][2]) - eye[2], place[at][1] - eye[1]] : kind === "lash" ? [place[at][2] * 5, 0] : fibres[at];
      twins.set(key, add({
        spot: place[at], normal: way[at], uv: [flats[corner][0], 1 - flats[corner][1]], weight: weights[order[at]], worn: worn[at], light: light[at], kind, from: at,
        masks: masks.map(mask => mask[at]), strand: kind === "skin" ? [strand[0], strand[1] * 8] : strand
      }));
    }
    return twins.get(key);
  };
  const hairs = new Map();
  const hairIndex = [];
  for (let i = 0; i < index.length; i += 3) {
    const three = [0, 1, 2].map(k => index[i + k]);
    if (three.every(hidden)) continue;
    const rowsOf = three.map((at, k) => rowOf(at, corners[i + k]));
    all.push(...rowsOf);
    if (three[0] < skinCount && three.some(at => hair.long[at] > 0.03)) hairIndex.push(...rowsOf.map(row => hairs.get(row) ?? (hairs.set(row, hairs.size), hairs.size - 1)));
  }
  const plain = names.map(() => 0);
  if (woman) {
    const knot = makeKnot(hair);
    const first = rows.length;
    const flat = knot.faces.flat();
    const turned = normalsOf(knot.points.map(({spot}) => spot), flat);
    // The first and the last point of a ring are the same place.
    knot.points.forEach(({spot, strand, light: lit}, i) => add({spot, normal: turned[i], uv: [0, 0], weight: new Map([[boneOf("head"), 1]]), worn: -9, light: lit, kind: "strand", masks: plain, strand}));
    all.push(...flat.map(at => at + first));
  }
  const shoes = makeShoes({place, isFoot, joints, floor});
  const first = rows.length;
  for (const {side, spot, normal, bend, light: lit, long, y, across} of shoes.points) {
    const key = side > 0 ? "R" : "L";
    add({spot, normal, uv: [clamp(0.5 + across / 16), 0], weight: new Map([[boneOf(`foot${key}`), 1 - bend], [boneOf(`toe${key}`), bend]]), worn: -9, light: lit, kind: "shoe", masks: plain, strand: [y * 4, long * 10]});
  }
  all.push(...shoes.faces.flat().map(at => at + first));

  const count = rows.length;
  if (count > 65535) throw new Error(`${count} points are too many`);
  const half = [0, 1, 2].map(axis => Math.max(...rows.map(({spot}) => Math.abs(spot[axis]))));
  const position = new Int16Array(count * 4);
  const normal = new Int8Array(count * 4);
  const flat = new Uint16Array(count * 2);
  const strands = new Int16Array(count * 2);
  const [skinBones, skinWeights, paint] = [new Uint8Array(count * 4), new Uint8Array(count * 4), new Uint8Array(count * 12)];
  rows.forEach((row, at) => {
    row.spot.forEach((value, axis) => { position[at * 4 + axis] = Math.round(value / half[axis] * 32767); });
    // The fourth number of a place says how far inside tight clothes it is, in sixteenths of a centimetre below 1.
    position[at * 4 + 3] = Math.round(row.worn / 16 * 32767);
    row.normal.forEach((value, axis) => { normal[at * 4 + axis] = Math.round(value * 127); });
    flat.set(row.uv.map(value => Math.round(clamp(value) * 65535)), at * 2);
    strands.set(row.strand.map(value => Math.round(Math.max(-60, Math.min(60, value)) / 64 * 32767)), at * 2);
    const list = [...row.weight].sort((a, b) => b[1] - a[1]).slice(0, 4);
    if (!list.length) list.push([boneOf("head"), 1]);
    const sum = list.reduce((total, [, value]) => total + value, 0);
    let left = 255;
    list.forEach(([bone, value], slot) => {
      const piece = slot === list.length - 1 ? left : Math.round(value / sum * 255);
      left -= piece;
      skinBones[at * 4 + slot] = bone;
      skinWeights[at * 4 + slot] = Math.max(0, piece);
    });
    row.masks.forEach((value, slot) => { paint[at * 12 + slot] = Math.round(clamp(value) * 255); });
    paint[at * 12 + 10] = Math.round(clamp(row.light) * 255);
    paint[at * 12 + 11] = KIND[row.kind];
  });
  // Hair stands on points of the skin: its length, how far it is from the hairline, the way it is combed and the strand it belongs to.
  const roots = [...hairs.keys()];
  const [rootOf, hairSize, hairComb, hairStrand] = [new Uint16Array(roots.length * 2), new Uint8Array(roots.length * 4), new Int8Array(roots.length * 4), new Int16Array(roots.length * 2)];
  roots.forEach((row, i) => {
    const at = rows[row].from;
    rootOf[i * 2] = row;
    hairSize.set([clamp(hair.long[at] / 4) * 255, clamp((hair.inside[at] + 1) / 5) * 255].map(Math.round), i * 4);
    hairComb.set(hair.comb[at].map(value => Math.round(value * 127)), i * 4);
    hairStrand.set(hair.strand[at].map(value => Math.round(Math.max(-60, Math.min(60, value)) / 64 * 32767)), i * 2);
  });

  const round = value => Array.isArray(value) ? value.map(round) : Math.round(value * 100) / 100;
  const info = {
    name, count, triangles: all.length / 3, half: half.map(value => Math.round(value * 10000) / 10000), floor: round(floor - 1), bones, muscles: names, roots: roots.length, hairs: hairIndex.length / 3,
    eye: round(eye), middle: round([joints.head[0] + 1.2, eye[1] + 1.5, 0]), joints: Object.fromEntries(Object.entries(joints).map(([key, value]) => [key, round(value)]))
  };
  let json = JSON.stringify(info);
  json += " ".repeat((4 - (json.length + 4) % 4) % 4);
  const pad = list => { const bytes = Buffer.from(list.buffer); return Buffer.concat([bytes, Buffer.alloc((4 - bytes.length % 4) % 4)]); };
  const file = Buffer.concat([Buffer.from(new Uint32Array([json.length]).buffer), Buffer.from(json), ...[position, normal, flat, strands, skinBones, skinWeights, paint, new Uint16Array(all), rootOf, hairSize, hairComb, hairStrand, new Uint16Array(hairIndex)].map(pad)]);
  writeFileSync(`${folder}body.bin`, file);
  console.log(name, count, "points,", all.length / 3, "triangles,", roots.length, "hair roots,", Math.round(file.length / 1024), "KB");
}

for (const name of process.argv[3] ? [process.argv[3]] : Object.keys(FIGURES)) build(name);
