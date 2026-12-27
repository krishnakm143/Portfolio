import {Bone, BufferAttribute, BufferGeometry, Matrix4, SkinnedMesh, Skeleton, Vector3} from "three";
import {add, dot, length, mix, sub, unit} from "./body.js";
import {makeRig} from "./rig.js";
import {hairMaterial, LOOKS, shadeOfRight, skinMaterial} from "./skin.js";

const SLOTS = 12;

// The file of one person, as tools/body.mjs writes it.
export function readBody(buffer) {
  const size = new Uint32Array(buffer, 0, 1)[0];
  const info = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size)));
  let at = 4 + size;
  const take = (Type, length) => {
    const list = new Type(buffer, at, length);
    at += Math.ceil(list.byteLength / 4) * 4;
    return list;
  };
  const {count, triangles, roots, hairs} = info;
  return {
    info, position: take(Int16Array, count * 4), normal: take(Int8Array, count * 4), flat: take(Uint16Array, count * 2), strand: take(Int16Array, count * 2),
    skin: take(Uint8Array, count * 4), weight: take(Uint8Array, count * 4), paint: take(Uint8Array, count * SLOTS), index: take(Uint16Array, triangles * 3),
    rootOf: take(Uint16Array, roots * 2), hairSize: take(Uint8Array, roots * 4), hairComb: take(Int8Array, roots * 4), hairStrand: take(Int16Array, roots * 2), hairIndex: take(Uint16Array, hairs * 3)
  };
}

// Parts of the body that can stand in front of others, with their thickness.
const PARTS = [["pelvis", "chest", 15], ["chest", "skull", 8], ...["R", "L"].flatMap(s => [[`shoulder${s}`, `elbow${s}`, 5], [`elbow${s}`, `hand${s}`, 4], [`hip${s}`, `knee${s}`, 7.5], [`knee${s}`, `ankle${s}`, 5]])];

function isCovered(spot, out, joints) {
  return PARTS.some(([from, to, wide]) => {
    const steps = [0, 1, 2, 3, 4, 5, 6].map(i => sub(mix(joints[from], joints[to], i / 6), spot));
    // The part the point itself lies on does not count.
    if (steps.some(step => length(step) < wide + 4)) return false;
    return steps.some(step => {
      const ahead = dot(step, out);
      return ahead > 0 && length(add(step, out, -ahead)) < wide;
    });
  });
}

// Where every point of the resting body is, in centimetres.
export function spotsOf({info, position}) {
  const spots = new Float32Array(info.count * 3);
  for (let i = 0; i < info.count; i++) for (let axis = 0; axis < 3; axis++) spots[i * 3 + axis] = position[i * 4 + axis] / 32767 * info.half[axis];
  return spots;
}

// The hair again and again, each layer a little further out and combed a little further.
function hairOf({rootOf, hairSize, hairComb, hairStrand, hairIndex, normal, skin, weight, info}, spots, layers) {
  const {roots} = info;
  const total = roots * layers;
  const [position, turned, strand, hair] = [new Float32Array(total * 3), new Float32Array(total * 3), new Int16Array(total * 2), new Float32Array(total * 3)];
  const [bones, weights] = [new Uint8Array(total * 4), new Uint8Array(total * 4)];
  const index = new Uint32Array(hairIndex.length * layers);
  for (let layer = 0; layer < layers; layer++) {
    const level = (layer + 1) / layers;
    for (let i = 0; i < roots; i++) {
      const [at, from] = [layer * roots + i, rootOf[i * 2]];
      const long = hairSize[i * 4] / 255 * 4;
      for (let axis = 0; axis < 3; axis++) {
        const [spot, out, comb] = [spots[from * 3 + axis], normal[from * 4 + axis] / 127, hairComb[i * 4 + axis] / 127];
        position[at * 3 + axis] = spot + (out * level + comb * level * level * 0.75) * long;
        turned[at * 3 + axis] = out + comb * 0.25 * level;
      }
      strand.set(hairStrand.subarray(i * 2, i * 2 + 2), at * 2);
      hair.set([level, hairSize[i * 4 + 1] / 255, long], at * 3);
      bones.set(skin.subarray(from * 4, from * 4 + 4), at * 4);
      weights.set(weight.subarray(from * 4, from * 4 + 4), at * 4);
    }
    hairIndex.forEach((at, i) => { index[layer * hairIndex.length + i] = at + layer * roots; });
  }
  const geometry = new BufferGeometry();
  for (const [name, list, size, whole] of [["position", position, 3], ["normal", turned, 3], ["strand", strand, 2, true], ["hair", hair, 3], ["skinIndex", bones, 4], ["skinWeight", weights, 4, true]]) geometry.setAttribute(name, new BufferAttribute(list, size, whole));
  geometry.setIndex(new BufferAttribute(index, 1));
  return geometry;
}

const bend = (joints, a, b, c) => Math.acos(Math.max(-1, Math.min(1, dot(unit(sub(joints[a], joints[b])), unit(sub(joints[c], joints[b])))))) * 180 / Math.PI;
const share = (value, from, to) => Math.max(0, Math.min(1, (value - from) / (to - from)));
// How much thicker a muscle can get, in centimetres.
const THICK = {chest: 0.75, back: 0.6, shoulders: 0.7, biceps: 1.35, triceps: 0.85, abs: 0.4, quads: 1, hams: 0.9, glutes: 0.9, calves: 0.9};

// How short each muscle is in a pose, from 0 (stretched) to 1. A short muscle is a thick one.
export function shortOf(joints) {
  const both = make => (make("R") + make("L")) / 2;
  const elbow = both(s => 180 - bend(joints, `shoulder${s}`, `elbow${s}`, `hand${s}`));
  const knee = both(s => 180 - bend(joints, `hip${s}`, `knee${s}`, `ankle${s}`));
  const hip = both(s => 180 - bend(joints, `shoulder${s}`, `hip${s}`, `knee${s}`));
  const upper = both(s => bend({...joints, low: sub(joints[`shoulder${s}`], joints.up)}, "low", `shoulder${s}`, `elbow${s}`));
  const ahead = both(s => dot(unit(sub(joints[`elbow${s}`], joints[`shoulder${s}`])), joints.front));
  const inward = both(s => -dot(unit(sub(joints[`elbow${s}`], joints[`shoulder${s}`])), joints.right) * (s === "R" ? 1 : -1));
  const heel = both(s => -joints[`toeWay${s}`][1]);
  return {
    chest: share(ahead + inward, -0.8, 1), back: share(-ahead, -0.6, 0.6), shoulders: share(upper, 10, 120), biceps: share(elbow, 15, 125), triceps: 1 - share(elbow, 5, 110),
    abs: share(-dot(joints.frontLow, joints.up), -0.1, 0.8), quads: 1 - share(knee, 5, 110), hams: share(knee, 0, 100) * 0.6 + (1 - share(hip, 0, 90)) * 0.4, glutes: 1 - share(hip, 5, 100), calves: share(heel, -0.1, 0.65)
  };
}

export function makePerson(body, pictures, name) {
  const {info, normal, flat, strand, skin, weight, paint, index} = body;
  const look = LOOKS[name];
  const geometry = new BufferGeometry();
  const spots = spotsOf(body);
  const worn = new Float32Array(info.count);
  for (let i = 0; i < info.count; i++) worn[i] = body.position[i * 4 + 3] / 32767;
  geometry.setAttribute("position", new BufferAttribute(spots, 3));
  geometry.setAttribute("worn", new BufferAttribute(worn, 1));
  geometry.setAttribute("skinIndex", new BufferAttribute(skin, 4));
  geometry.setAttribute("skinWeight", new BufferAttribute(weight, 4, true));
  for (const [slot, part] of ["paintA", "paintB", "paintC"].entries()) {
    const list = new Uint8Array(info.count * 4);
    for (let i = 0; i < info.count; i++) list.set(paint.subarray(i * SLOTS + slot * 4, i * SLOTS + slot * 4 + 4), i * 4);
    geometry.setAttribute(part, new BufferAttribute(list, 4, true));
  }
  geometry.setIndex(new BufferAttribute(index, 1));
  geometry.setAttribute("normal", new BufferAttribute(normal, 4, true));
  geometry.setAttribute("flat2", new BufferAttribute(flat, 2, true));
  geometry.setAttribute("strand", new BufferAttribute(strand, 2, true));
  const surface = skinMaterial(info, pictures, look);
  const bones = info.bones.map(() => new Bone());
  // The rig gives finished matrices, so three.js has nothing to work out.
  for (const bone of bones) bone.matrixAutoUpdate = bone.matrixWorldAutoUpdate = false;
  const skeleton = new Skeleton(bones, bones.map(() => new Matrix4()));
  const [mesh, hair] = [new SkinnedMesh(geometry, surface.material), new SkinnedMesh(hairOf(body, spots, look.line ? 7 : 12), hairMaterial(look))];
  for (const part of [mesh, hair]) {
    part.bind(skeleton, new Matrix4());
    part.frustumCulled = false;
    part.castShadow = part.receiveShadow = true;
  }
  hair.castShadow = false;
  const rig = makeRig(info);
  // The middle of every muscle on each side, then points all over it for when the middle looks away. Its name hangs on one of them.
  const middles = Object.fromEntries(info.muscles.map((muscle, slot) => [muscle, [1, -1].map(side => {
    const own = [];
    for (let i = 0; i < info.count; i++) if (paint[i * SLOTS + slot] > 170 && spots[i * 3 + 2] * side > 0) own.push(i);
    const center = [0, 1, 2].map(axis => own.reduce((sum, i) => sum + spots[i * 3 + axis], 0) / own.length);
    const far = i => Math.hypot(...center.map((value, axis) => spots[i * 3 + axis] - value));
    return [own.reduce((best, i) => far(i) < far(best) ? i : best, own[0]), ...own.filter((_, n) => n % Math.ceil(own.length / 14) === 0)];
  })]));
  const [point, sum] = [new Vector3(), new Vector3()];
  const skinned = (at, list, size, isPlace) => {
    sum.set(0, 0, 0);
    for (let k = 0; k < 4; k++) {
      const part = weight[at * 4 + k] / 255;
      if (!part) continue;
      point.set(list[at * size], list[at * size + 1], list[at * size + 2]);
      const matrix = bones[skin[at * 4 + k]].matrixWorld;
      sum.addScaledVector(isPlace ? point.applyMatrix4(matrix) : point.transformDirection(matrix), part);
    }
    return sum.toArray();
  };
  const green = shadeOfRight();
  return {
    parts: [mesh, hair],
    light: surface.light,
    take(joints, holds) {
      const matrices = rig(joints, holds);
      info.bones.forEach((bone, i) => bones[i].matrixWorld.copy(matrices[bone]));
    },
    // `effort` is how hard the working muscles pull, `work` which ones they are.
    show(joints, work, {effort = 0.6, ...state}) {
      const short = shortOf(joints);
      const bulge = Object.fromEntries(info.muscles.map(muscle => {
        const strong = Array.isArray(work) ? Number(work.includes(muscle)) : 0;
        return [muscle, THICK[muscle] * short[muscle] * (strong ? 0.35 + 0.75 * effort : 0.3)];
      }));
      surface.set({pulse: effort, bulge, ...state});
    },
    ghost(on) {
      mesh.material = on ? green : surface.material;
      hair.visible = !on;
    },
    // Where a muscle is seen best from a side, or nothing when it looks away or another part of the body is in front of it.
    // The main muscle always has a name (`must`), if need be on a point that is covered. `held` is the point of the picture before, which stays as long as it can.
    spotOf(muscle, out, joints, must, held) {
      const best = list => list.reduce((a, b) => b.seen > a.seen ? b : a, {seen: 0});
      const look = at => {
        const spot = skinned(at, spots, 3, true);
        const facing = dot(unit(skinned(at, normal, 4, false)), out);
        // Of two sides the one closer to the camera.
        return {at, spot, seen: facing > 0.3 && !isCovered(spot, out, joints) ? 2 + facing + dot(spot, out) * 0.006 : must ? Math.max(0, facing) : 0};
      };
      if (held !== undefined) {
        const now = look(held);
        if (now.seen > 1) return now;
      }
      const sides = (middles[muscle] ?? []).map(list => list.map(look));
      const middle = best(sides.map(list => list[0]));
      const found = middle.seen > 1 ? middle : best(sides.flat());
      return found.spot ? found : null;
    }
  };
}
