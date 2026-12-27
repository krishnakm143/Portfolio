import {
  ACESFilmicToneMapping, AdditiveBlending, BackSide, BoxGeometry, CanvasTexture, Color, DirectionalLight, HemisphereLight, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene,
  ShadowMaterial, WebGLRenderer
} from "three";
import {SIZES, solve} from "./body.js";
import {camera as eye, FAR, frameAt, frameOf, poseAt, posesOf} from "./frame.js";
import {makeGear} from "./gear.js";
import {drawAngle, drawFault, drawNames, drawWay, faultOf} from "./marks.js";
import {makePerson, readBody} from "./person.js";

export {readBody};

const RAD = Math.PI / 180;
const OPEN = ["open side", "open side"];
const between = (a, b, t) => a + (b - a) * t;

// The light of a photo studio: a dark room with a large soft lamp above and tall ones at the sides. It gives skin and metal their shine.
function studio() {
  const room = new Scene();
  const lamp = (color, strength, [wide, high], [x, y, z]) => {
    const mesh = new Mesh(new PlaneGeometry(wide, high), new MeshBasicMaterial({color: new Color(color).multiplyScalar(strength)}));
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
  };
  room.add(new Mesh(new BoxGeometry(20, 20, 20), new MeshBasicMaterial({color: "#15171c", side: BackSide})));
  lamp("#fff3e4", 13, [7, 5], [2, 8, 5]);
  lamp("#cfe0ff", 9, [2, 9], [-9, 2, -3]);
  lamp("#ffd9bd", 7, [2, 9], [9, 1, -2]);
  lamp("#e8efff", 5, [8, 2], [0, 5, -9]);
  return room;
}

// Light on the floor around the feet, fading out to the sides.
function glowOfFloor() {
  const canvas = Object.assign(document.createElement("canvas"), {width: 128, height: 128});
  const ctx = canvas.getContext("2d");
  const light = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  light.addColorStop(0, "rgba(255,255,255,1)");
  light.addColorStop(0.5, "rgba(255,255,255,.42)");
  light.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, 128, 128);
  return new CanvasTexture(canvas);
}

// One 3D scene draws every figure in the app. `paint` copies its picture into the canvas that asks.
export function makePainter(body, pictures, name = "man", canvas = document.createElement("canvas")) {
  const size = SIZES[name];
  const renderer = new WebGLRenderer({canvas, antialias: true, alpha: true});
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  // `show` says when the shadow is drawn anew.
  Object.assign(renderer.shadowMap, {enabled: true, autoUpdate: false});
  const scene = new Scene();
  const surround = () => {
    const room = new PMREMGenerator(renderer);
    scene.environment = room.fromScene(studio(), 0.03).texture;
    room.dispose();
  };
  surround();
  scene.environmentIntensity = 0.55;
  // A phone may take the graphics memory away while the app is in the background. This light was drawn there, so it is made again.
  canvas.addEventListener("webglcontextrestored", surround);
  const key = new DirectionalLight("#fff4e8", 2.7);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, {left: -140, right: 140, top: 140, bottom: -140, near: 10, far: 800});
  key.shadow.radius = 3.4;
  key.shadow.normalBias = 0.9;
  const [rim, warm] = [new DirectionalLight("#8fb8ff", 3.4), new DirectionalLight("#ffc3a1", 0.9)];
  const lights = [[key, 42, 50], [rim, 205, 26], [warm, -115, 16]];
  const floor = new Mesh(new PlaneGeometry(1200, 1200).rotateX(-Math.PI / 2), new ShadowMaterial({opacity: 0.6}));
  floor.receiveShadow = true;
  floor.position.y = -0.5;
  const pool = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new MeshBasicMaterial({map: glowOfFloor(), color: "#6d7486", transparent: true, opacity: 0.4, blending: AdditiveBlending, depthWrite: false}));
  pool.position.y = -0.7;
  const who = makePerson(body, pictures, name);
  const gear = makeGear();
  scene.add(...lights.flatMap(([light]) => [light, light.target]), new HemisphereLight("#dfe9ff", "#2a2420", 0.42), pool, floor, ...who.parts, gear.group);
  const camera = new PerspectiveCamera();

  function paint(ctx, width, height, move, view) {
    const {at, work = move.work, effort = 0.6, breath = 0, sweat = 0, blink = 0, yaw, pitch, wrong = 0, closer = 0, path = 0, angle = 0, seconds = 0, room: pad = 0.92, low = 0, aside = 0, frame, near = 0, region = "upper", labels} = view;
    // `low` keeps the bottom of the picture free for words, `aside` its right edge for buttons.
    const [broad, tall] = [width - aside, height - low];
    const poses = posesOf(move, wrong);
    const pose = poseAt(poses, at);
    pose.bend = (pose.bend ?? 0) - breath * 0.7;
    const joints = solve(pose, size);
    who.light(work, move.main);
    who.show(joints, work, {effort, breath: breath * 0.75, sweat, blink});

    const see = eye(yaw, pitch);
    let box = frame ? frameOf(move, ...frame, "", size) : frameAt(move, yaw, pitch, "", size);
    const whole = box;
    // The camera comes closer: to the part of the body that works, or to the place of the mistake.
    if (near) box = box.map((side, i) => between(side, frameAt(move, yaw, pitch, region, size)[i], near));
    if (closer) {
      const [x, y, deep] = see(faultOf(move, solve(poseAt(posesOf(move, 1), 0.8), size)));
      const reach = move.wrong.room ?? 42;
      box = box.map((side, i) => between(side, [x - reach * 0.8, y - reach, x + reach * 0.8, y + reach, deep][i], closer));
    }
    const scale = Math.min(broad * pad / (box[2] - box[0]), tall * pad / (box[3] - box[1]), tall / between(118, 62, Math.max(near, closer)));
    const [midX, midY, deep] = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2, box[4]];
    const [a, b] = [yaw * RAD, pitch * RAD];
    // The screen's own directions in the room.
    const right = [Math.cos(a), 0, -Math.sin(a)];
    const out = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)];
    const up = [-Math.sin(a) * Math.sin(b), Math.cos(b), -Math.cos(a) * Math.sin(b)];
    const middle = right.map((value, i) => value * midX - up[i] * midY + out[i] * deep);
    camera.position.set(...middle.map((value, i) => value + out[i] * FAR));
    camera.up.set(...up);
    camera.lookAt(...middle);
    camera.updateMatrixWorld();
    // The picture plane goes through the middle of the scene, so a centimetre there is `scale` points wide.
    const close = 60;
    const k = close / FAR / scale;
    camera.projectionMatrix.makePerspective(-broad / 2 * k, (width - broad / 2) * k, tall / 2 * k, (tall / 2 - height) * k, close, 2400);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    // The lights turn with the camera, so every view is lit well.
    for (const [light, turned, high] of lights) {
      const [side, rise] = [(yaw + turned) * RAD, high * RAD];
      light.target.position.set(joints.pelvis[0], 60, 0);
      light.position.set(joints.pelvis[0] + Math.sin(side) * Math.cos(rise) * 350, 60 + Math.sin(rise) * 350, Math.cos(side) * Math.cos(rise) * 350);
    }
    pool.position.x = joints.pelvis[0];
    pool.scale.setScalar(Math.max(330, (whole[2] - whole[0]) * 2.1));
    const ratio = ctx.canvas.width / width;
    const pixels = [Math.round(width * ratio), Math.round(height * ratio)];
    // The canvas only grows, so two views of different sizes do not make it anew on every frame.
    if (canvas.width < pixels[0] || canvas.height < pixels[1]) renderer.setSize(Math.max(canvas.width, pixels[0]), Math.max(canvas.height, pixels[1]), false);
    renderer.setViewport(0, 0, ...pixels);
    const show = shadow => {
      renderer.shadowMap.needsUpdate = shadow;
      renderer.render(scene, camera);
      ctx.drawImage(canvas, 0, canvas.height - pixels[1], ...pixels, 0, 0, width, height);
    };
    ctx.clearRect(0, 0, width, height);
    const holds = move.holds ?? OPEN;
    let good;
    if (wrong) {
      good = solve(poseAt(posesOf(move, 0), at), size);
      floor.visible = pool.visible = gear.group.visible = false;
      who.ghost(true);
      who.take(good, holds);
      ctx.globalAlpha = 0.75 * wrong;
      show(false);
      ctx.globalAlpha = 1;
      who.ghost(false);
      floor.visible = pool.visible = gear.group.visible = true;
    }
    who.take(joints, holds);
    gear.place(move.props?.(joints, at) ?? []);
    show(true);
    const place = point => {
      const [x, y, z] = see(point);
      const big = FAR / (FAR - (z - deep)) * scale;
      return [broad / 2 + (x - midX) * big, tall / 2 + (y - midY) * big];
    };
    if (path > 0.01 && move.trail && !move.hold) drawWay(ctx, place, move, {at, wrong, out, size, share: path});
    if (angle) drawAngle(ctx, place, move, joints, {at, share: angle, out, scale, wide: broad, high: tall});
    if (labels?.share) {
      const list = move.work.map((muscle, i) => {
        const spot = who.spotOf(muscle, out, joints, i < move.main, labels.kept?.[muscle]?.point);
        return spot && {muscle, point: spot.at, text: labels.names[muscle], helps: i >= move.main, at: place(spot.spot)};
      }).filter(Boolean);
      drawNames(ctx, width, height, {...labels, wide: near < 0.5 && box[2] - box[0] > (box[3] - box[1]) * 1.15, body: Object.values(joints).filter(point => point?.length === 3).map(place)}, list);
    }
    if (wrong > 0.5) drawFault(ctx, place, move, joints, good, {share: (wrong - 0.5) * 2, seconds, out});
  }
  return {
    paint, renderer,
    close() {
      renderer.dispose();
      renderer.forceContextLoss();
    }
  };
}
