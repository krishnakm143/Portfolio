import * as THREE from "three";
import {RoomEnvironment} from "three/addons/environments/RoomEnvironment.js";
import {ACTS, MOODS, bend, fit} from "./acts";
import {Face} from "./face";
import {PROPS} from "./props";
import {INK, ORANGE, QUARTER, WHITE, ball, paint, part, rbox, ring, stretch, tube} from "./parts";

const SHOULDER = [0.86, 1.92, 0.05], ARM = 0.88, TAN = Math.tan(THREE.MathUtils.degToRad(13));
const {clamp, lerp} = THREE.MathUtils;
const back = k => k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;

class Spring {                                             // follows a point and overshoots a little
  constructor(v) { this.v = [...v]; this.s = v.map(() => 0); }
  to(goal, dt, stiff = 150, damp = 15) {
    goal.forEach((g, i) => { if (!dt) { this.v[i] = g; this.s[i] = 0; return; } this.s[i] += ((g - this.v[i]) * stiff - this.s[i] * damp) * dt; this.v[i] += this.s[i] * dt; });
    return this.v;
  }
}

export class Robot {
  constructor(canvas, calm) {
    this.canvas = canvas; this.calm = calm;
    const r = this.renderer = new THREE.WebGLRenderer({canvas, antialias: true, alpha: true, powerPreference: "high-performance"});
    r.shadowMap.enabled = true;
    r.toneMapping = THREE.NoToneMapping;
    const s = this.scene = new THREE.Scene(), env = new THREE.PMREMGenerator(r);
    s.environment = env.fromScene(new RoomEnvironment(), 0.03).texture; s.environmentIntensity = 0.62; env.dispose();
    this.camera = new THREE.PerspectiveCamera(26, 1, 0.5, 80);
    const sun = this.sun = new THREE.DirectionalLight("#fff", 1.9);
    sun.position.set(-4, 9, 7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.03; sun.shadow.radius = 6;
    Object.assign(sun.shadow.camera, {left: -5, right: 5, top: 6, bottom: -4, far: 24});
    s.add(sun, sun.target);
    const floor = part(s, new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({color: INK, opacity: 0.24}), 0, 0, 0, -QUARTER);
    floor.castShadow = false;
    this.build();

    this.act = "hello"; this.mood = null; this.focus = false; this.time = 0; this.hop = 1; this.x = null; this.size = new Spring([1]);
    this.look = new Spring([0, 0]); this.aim = {x: 0, y: 0, live: 0}; this.lid = new Spring([0]); this.zoom = null; this.poked = 0;
    this.props = {}; this.rooms = {};
  }

  build() {
    const white = paint(WHITE), dark = paint(INK), accent = this.accent = paint(ORANGE);
    this.root = new THREE.Group(); this.scene.add(this.root);
    // One big ball to balance on.
    this.wheel = part(this.root, ball(0.52, 48), dark, 0, 0.52, 0);
    for (const ry of [0, QUARTER]) part(this.wheel, ring(0.5, 0.05), accent, 0, 0, 0, 0, ry);
    const body = this.body = new THREE.Group(); this.root.add(body);
    part(body, tube(0.62, 0.34, 0.5), dark, 0, 1.0);
    part(body, rbox(1.5, 1.12, 1.12, 0.46), white, 0, 1.62);
    part(body, rbox(0.62, 0.36, 0.1, 0.05), dark, 0, 1.66, 0.55);
    this.lights = [-1, 0, 1].map(i => part(body, ball(0.055, 16), new THREE.MeshStandardMaterial({color: ORANGE, emissive: ORANGE, emissiveIntensity: 1}), i * 0.16, 1.66, 0.6));
    part(body, tube(0.2, 0.3), dark, 0, 2.24);

    const head = this.head = new THREE.Group(); head.position.y = 3.05; body.add(head);
    part(head, rbox(2.35, 1.25, 1.75, 0.42), white, 0, -0.12);
    this.top = new THREE.Group(); this.top.position.set(0, 0.36, -0.7); head.add(this.top);
    part(this.top, rbox(2.35, 0.86, 1.75, 0.42), white, 0, 0, 0.7);
    part(this.top, tube(0.05, 0.42), dark, 0.62, 0.58, 0.55, 0, 0, -0.18);
    this.bulb = part(this.top, ball(0.14), accent, 0.7, 0.84, 0.55);
    part(head, rbox(2.02, 1.24, 0.3, 0.14), dark, 0, 0.03, 0.8);
    this.face = new Face();
    part(head, new THREE.PlaneGeometry(1.76, 1.06), new THREE.MeshBasicMaterial({map: this.face.texture}), 0, 0.03, 0.953).castShadow = false;
    const glass = part(head, rbox(1.94, 1.16, 0.04, 0.02), new THREE.MeshPhysicalMaterial({color: "#fff", transparent: true, opacity: 0.09, roughness: 0.04, clearcoat: 1}), 0, 0.03, 0.965); glass.castShadow = false;
    for (const s of [-1, 1]) { part(head, tube(0.4, 0.2), dark, s * 1.2, 0, 0, 0, 0, QUARTER); part(head, tube(0.31, 0.2), accent, s * 1.28, 0, 0, 0, 0, QUARTER); part(head, tube(0.13, 0.05), white, s * 1.39, 0, 0, 0, 0, QUARTER); }

    this.arms = [-1, 1].map(s => {
      part(body, ball(0.24), accent, s * SHOULDER[0], SHOULDER[1], SHOULDER[2]);
      const seg = () => part(body, tube(0.125, 1), white), hand = new THREE.Group(); body.add(hand);
      part(hand, ball(0.23), dark); part(hand, ring(0.17, 0.05), accent, 0, -0.1, 0, QUARTER);
      for (const x of [-0.12, 0, 0.12]) part(hand, new THREE.CapsuleGeometry(0.062, 0.16, 6, 14), dark, x * 1.15, 0.24, 0.03, 0.12, 0, -x * 2);
      part(hand, new THREE.CapsuleGeometry(0.062, 0.13, 6, 14), dark, -s * 0.22, 0.06, 0.05, 0, 0, s * 0.95);
      return {s, up: seg(), low: seg(), elbow: part(body, ball(0.16), dark), hand, at: new Spring([s * 1.3, 1.1, 0.4])};
    });
  }

  // Props are built the first time they are needed, then kept.
  prop(name) {
    if (!name) return null;
    if (!this.props[name]) {
      const g = new THREE.Group(), hand = new THREE.Group(), head = new THREE.Group();
      this.body.add(g); this.arms[1].hand.add(hand); this.head.add(head);
      this.props[name] = {update: PROPS[name](g, hand, head), groups: [g, hand, head], k: 0};
    }
    return this.props[name];
  }

  setAct(name) { if (name === this.act) return; this.act = name; if (name !== "shield") this.mood = null; this.hop = 0; this.wait = this.calm ? 0 : 0.32; this.dirty = true; }
  setMood(mood) { if (mood === this.mood) return; this.mood = mood; this.bounce = 1; this.dirty = true; }
  // Phones: the free space above each section's text, in pixels from the top of the screen.
  setRooms(rooms) { this.rooms = rooms; this.dirty = true; }
  setFocus(on) { this.focus = on; this.dirty = true; }
  setPointer(x, y) { this.aim = {x: x / innerWidth * 2 - 1, y: 1 - y / innerHeight * 2, live: 1}; }
  // A click on the head makes it spin and laugh. Returns whether it was hit.
  poke(x, y) {
    const p = this.head.getWorldPosition(new THREE.Vector3()).project(this.camera), dx = (x / innerWidth * 2 - 1 - p.x) * innerWidth, dy = (1 - y / innerHeight * 2 - p.y) * innerHeight;
    if (this.calm || Math.hypot(dx, dy) > innerHeight * 0.32) return false;
    this.hop = 0; this.wait = 0; this.poked = 1.6;
    return true;
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    if (w === this.w && h === this.h) return;
    this.w = w; this.h = h; this.tall = w < 860 && w <= h; this.zoom = null; this.x = null; this.dirty = true;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
  }

  // Where the robot appears, as a share of the screen, for the background wipe.
  spot() {
    const side = this.tall ? 0 : ACTS[this.act].side;
    return [50 + side * 24, this.tall ? 32 : 52];
  }

  frame(delta) {
    this.resize();
    if (this.calm && !this.dirty) return;
    this.dirty = false;
    const dt = this.calm ? 0 : clamp(delta, 0, 0.033), ease = rate => dt ? 1 - Math.exp(-dt * rate) : 1;
    this.time += dt;
    const t = this.calm ? 1.35 : this.time, act = ACTS[this.act], mood = act.prop === "shield" ? MOODS[this.mood] : null, hero = this.act === "hello";

    // Props: the last one shrinks away, then the next pops in.
    this.wait = Math.max(0, (this.wait ?? 0) - dt);
    const mine = this.wait ? null : this.prop(act.prop);
    let follow = null;
    for (const p of Object.values(this.props)) {
      p.k = this.calm ? +(p === mine) : clamp(p.k + (p === mine ? dt / 0.65 : -dt / 0.22), 0, 1);
      const on = p.k > 0;
      p.groups.forEach(g => { g.visible = on; g.scale.setScalar(Math.max(0.001, back(p.k))); });
      if (on) { const at = p.update?.(t, this.mood); if (p === mine) follow = at ?? null; }
    }

    // A hop with a spin whenever the act changes.
    this.hop = this.calm ? 1 : Math.min(1, this.hop + dt / 0.85);
    this.bounce = Math.max(0, (this.bounce ?? 0) - dt * 2.2);
    const h = this.hop, air = Math.sin(clamp((h - 0.12) / 0.7, 0, 1) * Math.PI), spin = THREE.MathUtils.smootherstep(h, 0.1, 0.85);
    const squash = h < 0.12 ? 1 - h * 1.7 : h > 0.8 ? 1 - Math.sin((h - 0.8) / 0.2 * Math.PI) * 0.16 : 1 + air * 0.07;
    const beat = 1 + Math.sin(t * 2.4) * 0.008 + Math.sin(this.bounce * Math.PI) * 0.09;
    this.root.position.y = air * (hero || this.tall ? 0.4 : 1.05);
    this.root.scale.set(1 / Math.sqrt(squash * beat), squash * beat, 1 / Math.sqrt(squash * beat));

    // Framing: view height in world units, and what height sits in the middle of the screen.
    const a = this.w / this.h, room = this.rooms[this.act] ?? {top: 68, foot: this.h * 0.45};
    const goal = this.tall ? fit(room, act.high ?? 4.4, act.wide ?? (hero ? 4 : 5.1), this.w, this.h) : {v: Math.max(hero ? 6.15 : 6.7, 10.4 / a), y: hero ? 2.05 : 2.5};
    const z = this.zoom ??= {...goal};
    z.v += (goal.v - z.v) * ease(4); z.y += (goal.y - z.y) * ease(4);
    const cam = this.camera, d = z.v / 2 / TAN;
    cam.position.set(0, z.y + d * 0.09, d); cam.lookAt(0, z.y, 0); cam.updateProjectionMatrix();
    const side = this.tall ? 0 : this.focus ? 1 : act.side, x = this.tall ? act.shift ?? 0 : side * z.v * a * 0.235;
    this.x = this.x === null ? x : this.x + (x - this.x) * ease(5);
    this.root.position.x = this.x; this.sun.position.x = this.x - 4; this.sun.target.position.x = this.x;
    this.wheel.rotation.z = -this.x / 0.52; this.wheel.rotation.x = Math.sin(t * 0.9) * 0.2;

    // Head and eyes follow the act, or the pointer when the act leaves them free.
    const base = this.head.getWorldPosition(new THREE.Vector3()).project(cam);
    let lx = clamp((this.aim.x - base.x) * 0.9, -0.75, 0.75) * this.aim.live, ly = clamp((this.aim.y - base.y) * 0.55, -0.35, 0.35) * this.aim.live;
    if (!this.aim.live) { lx = Math.sin(t * 0.6) * 0.3; ly = Math.sin(t * 0.43) * 0.1; }
    if (act.look === "prop" && follow) { lx = clamp(follow[0] * 0.33, -0.65, 0.65); ly = clamp((follow[1] - 2.9) * 0.22, -0.35, 0.35); }
    else if (Array.isArray(act.look)) { lx = act.look[0] + lx * 0.3; ly = act.look[1] + ly * 0.3; }
    if (mood) { lx = this.mood === "block" ? 0 : -0.45 * side; ly = -0.02; }
    const [px, py] = this.look.to([lx, ly], dt, 60, 11), sway = Math.sin(t * 2.2) * 0.05 * (act.sway ?? 0.35);
    this.head.rotation.set(-py * 0.8, px * 0.75, -sway * 1.2 + (this.mood === "flag" && mood ? 0.16 : 0));
    this.root.rotation.y = -side * 0.2 + px * 0.2 + (spin % 1) * Math.PI * 2;
    this.body.rotation.z = sway; this.body.rotation.x = this.mood === "block" && mood ? 0.08 : 0;
    this.poked = Math.max(0, this.poked - dt);
    const open = this.lid.to([act.prop === "memory" && !this.wait ? 1 : 0], dt, 90, 9)[0];
    this.top.rotation.x = -open * 1.15; this.bulb.scale.setScalar(1 + Math.max(0, Math.sin(t * 3)) * 0.12);
    this.lights.forEach((l, i) => { l.material.emissiveIntensity = 0.25 + Math.max(0, Math.sin(t * 4 - i)) * 0.9; });
    this.face.draw(this.poked ? "happy" : mood?.face ?? act.face ?? "plain", t, dt, {x: px, y: py}, ease(12));

    const hands = this.poked ? ACTS.bye.hands(t) : (mood ?? act).hands(t, follow);
    this.arms.forEach((arm, i) => {
      const from = [arm.s * SHOULDER[0], SHOULDER[1], SHOULDER[2]], [elbow, end] = bend(from, arm.at.to(hands[i], dt), ARM, ARM, [arm.s * 0.9, -0.75, -0.25]);
      stretch(arm.up, from, elbow); stretch(arm.low, elbow, end); arm.elbow.position.set(...elbow); arm.hand.position.set(...end);
      const dir = end[1] - elbow[1];
      arm.hand.rotation.set(0, 0, clamp((elbow[0] - end[0]) * 1.1, -0.9, 0.9) * (dir > 0 ? 1 : 0.4));
    });
    this.renderer.render(this.scene, cam);
  }

  dispose() { this.renderer.dispose(); }
}
