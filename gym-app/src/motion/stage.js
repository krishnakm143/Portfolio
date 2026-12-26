import {
  ACESFilmicToneMapping, Bone, BufferAttribute, BufferGeometry, DirectionalLight, HemisphereLight, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  OrthographicCamera, PlaneGeometry, PMREMGenerator, Scene, ShadowMaterial, Skeleton, SkinnedMesh, Texture, Vector3, WebGLRenderer
} from "three";
import {RoomEnvironment} from "three/addons/environments/RoomEnvironment.js";
import {add, dot, mix, solve, unit} from "./body.js";
import {camera as eye, frameAt, frameOf, poseAt, posesOf} from "./frame.js";
import {makeGear} from "./gear.js";
import {makeRig} from "./rig.js";

const SLOTS = 12;

export function readBody(buffer) {
  const size = new Uint32Array(buffer, 0, 1)[0];
  const info = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size)));
  let at = 4 + size;
  const take = (Type, length) => {
    const list = new Type(buffer, at, length);
    at += list.byteLength;
    return list;
  };
  const {count, triangles} = info;
  return {info, position: take(Int16Array, count * 4), normal: take(Int8Array, count * 4), flat: take(Uint16Array, count * 2), skin: take(Uint8Array, count * 4), weight: take(Uint8Array, count * 4), paint: take(Uint8Array, count * SLOTS), index: take(Uint16Array, triangles * 3)};
}

function skinMaterial(muscles, picture) {
  const detail = {value: new Texture(picture)};
  Object.assign(detail.value, {anisotropy: 4, flipY: false, needsUpdate: true});
  const glow = {value: Array.from({length: 12}, () => 0)};
  const pulse = {value: 1};
  const material = new MeshStandardMaterial({color: "#ffffff", roughness: 0.58, metalness: 0});
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, {glow, pulse, detail});
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 paintA; attribute vec4 paintB; attribute vec4 paintC; attribute vec2 flat2;\nvarying vec2 vFlat; varying vec4 vA; varying vec4 vB; varying vec4 vC; varying vec3 vRest;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvA = paintA; vB = paintB; vC = paintC; vRest = position; vFlat = flat2;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float glow[12]; uniform float pulse; uniform sampler2D detail;\nvarying vec2 vFlat; varying vec4 vA; varying vec4 vB; varying vec4 vC; varying vec3 vRest;\nfloat edge(float value, float at) { float w = fwidth(value) + 0.0001; return smoothstep(at - w, at + w, value); }")
      .replace("#include <color_fragment>", `
        vec3 fine = texture2D(detail, vFlat).xyz;
        float hollow = vC.z * mix(0.45, 1.0, fine.z);
        vec3 body = mix(vec3(0.035, 0.038, 0.048), vec3(0.30, 0.31, 0.335), smoothstep(0.12, 0.98, hollow));
        float m[10];
        m[0] = vA.x; m[1] = vA.y; m[2] = vA.z; m[3] = vA.w; m[4] = vB.x; m[5] = vB.y; m[6] = vB.z; m[7] = vB.w; m[8] = vC.x; m[9] = vC.y;
        float heat = 0.0;
        for (int i = 0; i < 10; i++) heat = max(heat, smoothstep(0.22, 0.5, m[i]) * glow[i]);
        vec3 hot = mix(vec3(0.12, 0.002, 0.002), vec3(0.62, 0.018, 0.008), smoothstep(0.2, 0.9, hollow));
        body = mix(body, hot, heat * (0.72 + 0.28 * pulse));
        // Shorts, with a light stripe down the side.
        float leg = abs(vRest.z);
        float shorts = edge(vRest.y, -13.0) * (1.0 - edge(vRest.y, 19.5)) * (1.0 - edge(leg, 24.0));
        float band = edge(vRest.y, 16.6);
        vec3 cloth = mix(vec3(0.018, 0.022, 0.032), vec3(0.07, 0.08, 0.1), band);
        body = mix(body, mix(cloth, hot * 0.62, heat * (0.55 + 0.35 * pulse) * (1.0 - band)), shorts);
        // Shoes.
        float shoe = step(0.3, vC.w) * step(vC.w, 0.7);
        float sole = 1.0 - edge(vRest.y, -80.4);
        float flash = edge(vRest.y, -79.6) * (1.0 - edge(vRest.y, -78.9));
        vec3 upper = mix(vec3(0.045, 0.05, 0.065), vec3(0.9, 0.42, 0.02), flash);
        body = mix(body, mix(upper, vec3(0.62), sole), shoe);
        // Eyes and short hair that gets thin at the edge.
        body = mix(body, vec3(0.55), step(0.7, vC.w));
        float line = vRest.x < 2.0 ? mix(74.0, 81.4, clamp((vRest.x + 3.0) / 5.0, 0.0, 1.0)) : vRest.x < 8.0 ? mix(81.4, 82.4, (vRest.x - 2.0) / 6.0) : mix(82.4, 87.0, smoothstep(8.0, 11.5, vRest.x));
        body = mix(body, vec3(0.012, 0.012, 0.016), smoothstep(line - 0.3, line + 1.3, vRest.y) * 0.94);
        diffuseColor.rgb *= body;
        float lit = heat * (1.0 - shorts * 0.6) * (1.0 - band * shorts) * (1.0 - shoe);`)
      .replace("#include <normal_fragment_maps>", `
        vec3 p1 = dFdx(-vViewPosition), p2 = dFdy(-vViewPosition);
        vec2 u1 = dFdx(vFlat), u2 = dFdy(vFlat);
        vec3 q1 = cross(p2, normal), q2 = cross(normal, p1);
        vec3 tan = q1 * u1.x + q2 * u2.x, bit = q1 * u1.y + q2 * u2.y;
        float size = inversesqrt(max(max(dot(tan, tan), dot(bit, bit)), 1e-20));
        vec2 tilt = (fine.xy * 2.0 - 1.0) * (1.0 - shorts * 0.75) * (1.0 - shoe);
        normal = normalize(tan * size * tilt.x + bit * size * tilt.y + normal * sqrt(max(0.05, 1.0 - dot(tilt, tilt))));`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.85, shorts); roughnessFactor = mix(roughnessFactor, 0.42, lit);")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.07, 0.015) * lit * (0.05 + 0.2 * pulse);");
  };
  return {material, light: work => {
    // A list lights the muscles fully, an object says how much.
    muscles.forEach((name, i) => { glow.value[i] = Array.isArray(work) ? Number(work.includes(name)) : work[name] ?? 0; });
  }, setPulse: value => { pulse.value = value; }};
}

// The right form, shown as a green shape behind the mistake: bright at the rim, so its outline reads well.
function shadeOfRight() {
  const material = new MeshBasicMaterial({color: "#ffffff"});
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vTurn;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvTurn = transformedNormal;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vTurn;")
      .replace("#include <color_fragment>", "float rim = pow(1.0 - abs(normalize(vTurn).z), 1.6);\ndiffuseColor.rgb = mix(vec3(0.03, 0.30, 0.13), vec3(0.25, 1.0, 0.5), rim);");
  };
  return material;
}

function person({info, position, normal, flat, skin, weight, paint, index}, picture) {
  const geometry = new BufferGeometry();
  const spots = new Float32Array(info.count * 3);
  for (let i = 0; i < info.count; i++) for (let axis = 0; axis < 3; axis++) spots[i * 3 + axis] = position[i * 4 + axis] / 32767 * info.half[axis];
  geometry.setAttribute("position", new BufferAttribute(spots, 3));
  geometry.setAttribute("skinIndex", new BufferAttribute(skin, 4));
  geometry.setAttribute("skinWeight", new BufferAttribute(weight, 4, true));
  for (const [slot, name] of ["paintA", "paintB", "paintC"].entries()) {
    const part = new Uint8Array(info.count * 4);
    for (let i = 0; i < info.count; i++) part.set(paint.subarray(i * SLOTS + slot * 4, i * SLOTS + slot * 4 + 4), i * 4);
    geometry.setAttribute(name, new BufferAttribute(part, 4, true));
  }
  geometry.setIndex(new BufferAttribute(index, 1));
  geometry.setAttribute("normal", new BufferAttribute(normal, 4, true));
  geometry.setAttribute("flat2", new BufferAttribute(flat, 2, true));
  const look = skinMaterial(info.muscles, picture);
  const mesh = new SkinnedMesh(geometry, look.material);
  const bones = info.bones.map(() => new Bone());
  // The rig gives finished matrices, so three.js has nothing to work out.
  for (const bone of bones) bone.matrixAutoUpdate = bone.matrixWorldAutoUpdate = false;
  mesh.bind(new Skeleton(bones, bones.map(() => new Matrix4())), new Matrix4());
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  const rig = makeRig(info);
  // The middle of every muscle on each side, then points all over it for when the middle looks away. Its name hangs on one of them.
  const middles = Object.fromEntries(info.muscles.map((name, slot) => [name, [1, -1].map(side => {
    const own = [];
    for (let i = 0; i < info.count; i++) if (paint[i * SLOTS + slot] > 170 && spots[i * 3 + 2] * side > 0) own.push(i);
    const center = [0, 1, 2].map(axis => own.reduce((sum, i) => sum + spots[i * 3 + axis], 0) / own.length);
    const far = i => Math.hypot(...center.map((value, axis) => spots[i * 3 + axis] - value));
    return [own.reduce((best, i) => far(i) < far(best) ? i : best, own[0]), ...own.filter((_, n) => n % Math.ceil(own.length / 14) === 0)];
  })]));
  const [point, sum] = [new Vector3(), new Vector3()];
  const skinned = (index, list, size, w) => {
    sum.set(0, 0, 0);
    for (let k = 0; k < 4; k++) {
      const share = weight[index * 4 + k] / 255;
      if (!share) continue;
      point.set(list[index * size], list[index * size + 1], list[index * size + 2]);
      const matrix = bones[skin[index * 4 + k]].matrixWorld;
      sum.addScaledVector(w ? point.applyMatrix4(matrix) : point.transformDirection(matrix), share);
    }
    return sum.toArray();
  };
  const own = look.material;
  const green = shadeOfRight();
  return {mesh, look, take(joints, holds) {
    const matrices = rig(joints, holds);
    info.bones.forEach((name, i) => bones[i].matrixWorld.copy(matrices[name]));
  }, ghost(on) {
    mesh.material = on ? green : own;
  }, // Where a muscle is seen best from a side, or nothing when it is hidden.
  spotOf(name, out) {
    const seen = index => dot(unit(skinned(index, normal, 4, false)), out);
    const best = list => list.reduce((a, b) => b[1] > a[1] ? b : a);
    const sides = (middles[name] ?? []).map(list => list.map(index => [index, seen(index)]));
    const middle = best(sides.map(list => list[0]));
    const [index, share] = middle[1] > 0.3 ? middle : best(sides.flat());
    return share > 0.3 ? skinned(index, spots, 3, true) : null;
  }};
}

// Where a mistake is seen. The skin of the back lies behind the middle of the spine.
function faultOf({wrong: {spot}}, joints) {
  if (spot === "back") return add(add(mix(mix(joints.pelvis, joints.chest, 0.5), joints.waist, 0.6), joints.front, -4), joints.frontLow, -4);
  return spot === "hips" ? joints.pelvis : joints[spot];
}

const RAD = Math.PI / 180;
const OPEN = ["open side", "open side"];

// One 3D scene draws every figure in the app. `paint` copies its picture into the canvas that asks.
export function makePainter(body, picture, canvas = document.createElement("canvas")) {
  const renderer = new WebGLRenderer({canvas, antialias: true, alpha: true});
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  const scene = new Scene();
  const surround = () => {
    const room = new PMREMGenerator(renderer);
    scene.environment = room.fromScene(new RoomEnvironment(), 0.04).texture;
    room.dispose();
  };
  surround();
  scene.environmentIntensity = 0.3;
  // A phone may take the graphics memory away while the app is in the background. This light was drawn there, so it is made again.
  canvas.addEventListener("webglcontextrestored", surround);
  const key = new DirectionalLight("#fff1e2", 2.7);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, {left: -150, right: 150, top: 150, bottom: -150, near: 10, far: 800});
  key.shadow.radius = 5;
  key.shadow.normalBias = 0.8;
  const [rim, warm] = [new DirectionalLight("#86b4ff", 3.2), new DirectionalLight("#ff8a5c", 1)];
  const lights = [[key, 45, 52], [rim, 205, 28], [warm, -75, 12]];
  const floor = new Mesh(new PlaneGeometry(1200, 1200).rotateX(-Math.PI / 2), new ShadowMaterial({opacity: 0.55}));
  floor.receiveShadow = true;
  floor.position.y = -0.5;
  const who = person(body, picture);
  const gear = makeGear();
  scene.add(...lights.flatMap(([light]) => [light, light.target]), new HemisphereLight("#dfe9ff", "#20242e", 0.35), floor, who.mesh, gear.group);
  const camera = new OrthographicCamera(-1, 1, 1, -1, 1, 3000);

  function paint(ctx, width, height, move, view) {
    const {at, work = move.work, effort = 0.6, yaw, pitch, wrong = 0, trail = true, seconds = 0, room: pad = 0.88, low = 0, aside = 0, frame, labels} = view;
    // `low` keeps the bottom of the picture free for words, `aside` its right edge for buttons.
    const [broad, tall] = [width - aside, height - low];
    const poses = posesOf(move, wrong);
    const pose = poseAt(poses, at);
    // Nobody is perfectly still: the chest moves with the breath, most of all when a pose is held.
    const breath = Math.sin(seconds * 1.7) * (move.hold ? 1.2 : 0.6);
    pose.bend = (pose.bend ?? 0) + breath;
    const joints = solve(pose);
    who.look.light(work);
    who.look.setPulse(effort);

    const see = eye(yaw, pitch);
    const box = frame ? frameOf(move, ...frame) : frameAt(move, yaw, pitch);
    let scale = Math.min(broad * pad / (box[2] - box[0]), tall * pad / (box[3] - box[1]), tall / 120);
    let [midX, midY] = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
    if (wrong) {
      // The camera moves in on the mistake.
      const [x, y] = see(faultOf(move, solve(poseAt(posesOf(move, 1), 0.8))));
      const [closer, towards] = move.wrong.close ?? [0.07, 0.14];
      scale *= 1 + closer * wrong;
      [midX, midY] = [midX + (x - midX) * towards * wrong, midY + (y - midY) * towards * wrong];
    }
    const [a, b] = [yaw * RAD, pitch * RAD];
    // The screen's own directions in the room.
    const right = [Math.cos(a), 0, -Math.sin(a)];
    const out = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)];
    const up = [-Math.sin(a) * Math.sin(b), Math.cos(b), -Math.cos(a) * Math.sin(b)];
    const middle = right.map((value, i) => value * midX - up[i] * midY);
    camera.position.set(...middle.map((value, i) => value + out[i] * 900));
    camera.up.set(...up);
    camera.lookAt(...middle);
    Object.assign(camera, {left: -broad / 2 / scale, right: (width - broad / 2) / scale, top: tall / 2 / scale, bottom: (tall / 2 - height) / scale});
    camera.updateProjectionMatrix();
    // The lights turn with the camera, so every view is lit well.
    for (const [light, turned, high] of lights) {
      const [side, rise] = [(yaw + turned) * RAD, high * RAD];
      light.target.position.set(joints.pelvis[0], 60, 0);
      light.position.set(joints.pelvis[0] + Math.sin(side) * Math.cos(rise) * 350, 60 + Math.sin(rise) * 350, Math.cos(side) * Math.cos(rise) * 350);
    }
    const ratio = ctx.canvas.width / width;
    const size = [Math.round(width * ratio), Math.round(height * ratio)];
    // The canvas only grows, so two views of different sizes do not make it anew on every frame.
    if (canvas.width < size[0] || canvas.height < size[1]) renderer.setSize(Math.max(canvas.width, size[0]), Math.max(canvas.height, size[1]), false);
    renderer.setViewport(0, 0, ...size);
    const show = () => {
      renderer.render(scene, camera);
      ctx.drawImage(canvas, 0, canvas.height - size[1], ...size, 0, 0, width, height);
    };
    ctx.clearRect(0, 0, width, height);
    if (wrong) {
      floor.visible = gear.group.visible = false;
      who.ghost(true);
      who.take(solve(poseAt(posesOf(move, 0), at)), move.holds ?? OPEN);
      ctx.globalAlpha = 0.75 * wrong;
      show();
      ctx.globalAlpha = 1;
      who.ghost(false);
      floor.visible = gear.group.visible = true;
    }
    who.take(joints, move.holds ?? OPEN);
    gear.place(move.props?.(joints, at) ?? []);
    ctx.save();
    ctx.translate(broad / 2 - midX * scale, tall / 2 - midY * scale);
    ctx.scale(scale, scale);
    if (trail && move.trail && !move.hold) path(ctx, see, move, poses, wrong, at);
    ctx.restore();
    show();
    const place = point => {
      const [x, y] = see(point);
      return [broad / 2 + (x - midX) * scale, tall / 2 + (y - midY) * scale];
    };
    if (labels?.share) name(ctx, width, height, {...labels, wide: box[2] - box[0] > (box[3] - box[1]) * 1.15, body: Object.values(joints).filter(point => point?.length === 3).map(place)}, move.work.map(muscle => {
      const spot = who.spotOf(muscle, out);
      return spot && {text: labels.names[muscle], at: place(spot)};
    }).filter(Boolean));
    if (wrong > 0.6) {
      marker(ctx, ...place(faultOf(move, joints)), seconds);
    }
  }
  return {paint, renderer};
}

// The way the hands or the body travel, drawn behind the person. The part already done is bright.
function path(ctx, see, move, poses, wrong, at) {
  const color = wrong > 0.5 ? "255,120,100" : "255,196,60";
  const steps = 24;
  const points = Array.from({length: steps + 1}, (_, i) => {
    const joints = solve(poseAt(poses, i / steps));
    return see(joints[move.trail === "hands" ? "handR" : move.trail]);
  });
  ctx.lineCap = "round";
  for (let i = 1; i <= steps; i++) {
    ctx.strokeStyle = `rgba(${color},${i / steps <= at ? 0.9 : 0.25})`;
    ctx.lineWidth = i / steps <= at ? 2.4 : 1.4;
    ctx.beginPath();
    ctx.moveTo(...points[i - 1].slice(0, 2));
    ctx.lineTo(...points[i].slice(0, 2));
    ctx.stroke();
  }
}

function marker(ctx, x, y, seconds) {
  const beat = (seconds * 0.8) % 1;
  for (const [r, width, alpha] of [[20, 3.5, 1], [20 + beat * 22, 2, 0.7 * (1 - beat)]]) {
    ctx.lineWidth = width;
    ctx.strokeStyle = `rgba(255,214,60,${alpha})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    ctx.stroke();
  }
}

// The names of the working muscles beside the body, each with a line that grows out of it. `body` are points a name should not cover.
function name(ctx, width, height, {share, wide, body, top = 26, tools = 170, bottom = 24}, list) {
  ctx.font = "650 16px 'SN Pro Variable', sans-serif";
  ctx.textBaseline = "middle";
  const least = {left: top, right: top};
  const count = {left: 0, right: 0};
  const placed = list.sort((a, b) => a.at[1] - b.at[1]).map(({text, at: [x, y]}) => {
    const long = ctx.measureText(text).width;
    const spot = side => {
      const line = Math.min(height - bottom, wide ? least[side] : Math.max(least[side], y - 14));
      const left = side === "left" ? 16 : width - (line < tools ? 72 : 16) - long;
      const covered = body.filter(([px, py]) => px > left - 16 && px < left + long + 16 && Math.abs(py - line) < 24).length;
      return {side, line, left, covered};
    };
    // Above a lying body there is room on the left, beside a standing one on both sides.
    const near = wide || x < width / 2 ? "left" : "right";
    const [first, second] = near === "left" ? [spot("left"), spot("right")] : [spot("right"), spot("left")];
    const full = !wide && count[first.side] > count[second.side] + 1;
    const best = second.covered < first.covered || full && second.covered <= first.covered ? second : first;
    count[best.side] += 1;
    least[best.side] = best.line + 30;
    return {...best, text, long, x, y};
  });
  let turn = 0;
  for (const {text, long, x, y, side, line, left} of placed) {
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
    ctx.arc(x, y, 4.5 * reach, 0, 7);
    ctx.fill();
    ctx.globalAlpha = Math.max(0, part * 2 - 1);
    ctx.fillText(text, left, line);
    ctx.globalAlpha = 1;
  }
}
