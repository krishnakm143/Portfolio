import {BufferAttribute, BufferGeometry, Color, PerspectiveCamera, Points, Scene, ShaderMaterial, Vector3, Vector4, WebGLRenderer} from "three";
import {mulberry32} from "./random";
import {shapes, textShape} from "./shapes";

const FONT = '"Archivo Variable", Archivo, sans-serif';
const CAMERA_Z = 10;
const FOV = 35;

// How each shape sits. yaw and pitch in radians; sway is how far it turns by itself;
// size multiplies the default; motion 1 = speaking wave, 2 = rippling floor.
const POSES = {
  name: {sway: 0.05, place: "hero"},
  scatter: {sway: 0.12, place: "full"},
  glucose: {yaw: -0.3, pitch: 0.08, sway: 0.16},
  molecule: {yaw: -0.3, pitch: 0.12, sway: 0.5, size: 1.1},
  seating: {yaw: -0.25, pitch: 0.6, sway: 0.2, size: 0.92},
  graph: {sway: 0.6, pitch: 0.1},
  layers: {yaw: 0.5, pitch: 0.42, sway: 0.25, size: 0.98},
  wave: {yaw: -0.35, sway: 0.15, motion: 1},
  table: {yaw: -0.4, pitch: 0.18, sway: 0.16},
  router: {yaw: -0.2, pitch: 0.06, sway: 0.14},
  shield: {yaw: 0.1, sway: 0.4, size: 1.05},
  floor: {pitch: 0.32, sway: 0.03, motion: 2, place: "floor"}
};

const vertexShader = /* glsl */ `
  // position holds three random numbers per point; aFrom and aTo are the real places.
  attribute vec4 aFrom;
  attribute vec4 aTo;
  uniform vec4 uPlaceFrom, uPlaceTo;   // offset, scale
  uniform vec3 uTurnFrom, uTurnTo;     // yaw, pitch, motion
  uniform float uMix, uIntro, uTime, uSize, uCalm;
  uniform vec3 uPointer;               // world x, y, strength
  varying float vAccent;
  varying float vFade;

  vec3 place(vec3 p, vec4 at, vec3 turn) {
    if (turn.z > 1.5) p.y += (0.045 * sin(p.x * 7.0 + uTime) + 0.03 * sin(p.z * 9.0 - uTime * 0.8)) * uCalm;
    else if (turn.z > 0.5) p.y *= 0.72 + 0.4 * sin(p.x * 11.0 - uTime * 3.4) * sin(p.x * 3.0 + uTime * 1.3) * uCalm;
    float cy = cos(turn.x), sy = sin(turn.x), cp = cos(turn.y), sp = sin(turn.y);
    p = vec3(cy * p.x + sy * p.z, p.y, cy * p.z - sy * p.x);
    p = vec3(p.x, cp * p.y - sp * p.z, sp * p.y + cp * p.z);
    return p * at.w + at.xyz;
  }

  void main() {
    // Points leave at different times, so a shape pours into the next one.
    float t = clamp(uMix * 1.45 - position.x * 0.45, 0.0, 1.0);
    t = t * t * (3.0 - 2.0 * t);
    vec3 p = mix(place(aFrom.xyz, uPlaceFrom, uTurnFrom), place(aTo.xyz, uPlaceTo, uTurnTo), t);
    float flight = sin(t * 3.14159) * uCalm;
    float angle = position.y * 6.2832 + t * 3.0;
    p += vec3(cos(angle), sin(angle), sin(angle * 1.7)) * flight * (0.25 + position.z * 1.1);

    float arrive = clamp(uIntro * 1.5 - position.y * 0.5, 0.0, 1.0);
    arrive = 1.0 - pow(1.0 - arrive, 4.0);
    p = mix(vec3((position.x - 0.5) * 16.0, (position.z - 0.5) * 9.0, (position.y - 0.5) * 12.0), p, arrive);

    p += 0.014 * uCalm * vec3(sin(uTime * 0.9 + position.x * 40.0), cos(uTime * 0.8 + position.y * 40.0), 0.0);

    vec2 away = p.xy - uPointer.xy;
    float push = (1.0 - smoothstep(0.0, 0.85, length(away))) * uPointer.z;
    p += vec3(normalize(away + 0.0001) * push * 0.42, push * (position.z - 0.2) * 1.6);

    vec4 view = viewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * view;
    gl_PointSize = uSize * (0.65 + position.z * 0.7) * (${CAMERA_Z.toFixed(1)} / -view.z);
    vAccent = mix(aFrom.w, aTo.w, t);
    vFade = smoothstep(-16.0, -8.5, view.z) * arrive;
  }
`;

const fragmentShader = /* glsl */ `
  precision mediump float;
  uniform vec3 uIce, uMarigold;
  uniform float uOpacity;
  varying float vAccent;
  varying float vFade;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float alpha = 1.0 - smoothstep(0.36, 0.5, d);
    if (alpha < 0.02) discard;
    gl_FragColor = vec4(mix(uIce, uMarigold, vAccent), alpha * uOpacity * mix(0.35, 0.95, vFade));
  }
`;

const srgb = hex => {
  const c = new Color();
  c.setStyle(hex, ""); // keep the CSS value: the shader writes display colours directly
  return new Vector3(c.r, c.g, c.b);
};

export class Field {
  // names: one shape per stage, in page order. "name" is the headline text.
  constructor(canvas, names, {calm = false, headline}) {
    this.renderer = new WebGLRenderer({canvas, alpha: true, antialias: false, powerPreference: "high-performance"});
    this.calm = calm;
    this.names = names;
    this.headline = headline;
    this.count = window.innerWidth < 760 ? 9000 : 20000;
    this.stage = 0;
    this.target = 0;
    this.focus = 0;
    this.focusTarget = 0;
    this.fade = 1;
    this.time = 0;
    this.scroll = 0;
    this.pointer = {x: 0, y: 0, strength: 0, goal: 0, tiltX: 0, tiltY: 0};
    this.slowFrames = 0;
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

    this.camera = new PerspectiveCamera(FOV, 1, 0.1, 40);
    this.camera.position.z = CAMERA_Z;
    this.scene = new Scene();
    this.buffers = {};

    const random = mulberry32(3);
    this.geometry = new BufferGeometry();
    this.geometry.setAttribute("position", new BufferAttribute(Float32Array.from({length: this.count * 3}, random), 3));

    this.material = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uPlaceFrom: {value: new Vector4()},
        uPlaceTo: {value: new Vector4()},
        uTurnFrom: {value: new Vector3()},
        uTurnTo: {value: new Vector3()},
        uMix: {value: 0},
        uIntro: {value: calm ? 1 : 0},
        uTime: {value: 0},
        uSize: {value: 3},
        uCalm: {value: calm ? 0 : 1},
        uPointer: {value: new Vector3()},
        uIce: {value: srgb("#e9f1ff")},
        uMarigold: {value: srgb("#ffb224")},
        uOpacity: {value: 1}
      }
    });
    const points = new Points(this.geometry, this.material);
    points.frustumCulled = false;
    this.scene.add(points);
    this.resize();
  }

  get intro() {
    return this.material.uniforms.uIntro.value;
  }

  set intro(v) {
    this.material.uniforms.uIntro.value = v;
  }

  resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.halfHeight = CAMERA_Z * Math.tan((FOV * Math.PI) / 360);
    this.halfWidth = this.halfHeight * this.camera.aspect;
    this.narrow = width < 860;
    const stacked = this.camera.aspect < 0.95;
    if (stacked !== this.stacked) {
      this.stacked = stacked;
      delete this.buffers.name;
      const data = textShape(this.count, stacked ? this.headline : [this.headline.join(" ")], FONT);
      if (!data) throw new Error("Text could not be drawn");
      this.buffers.name = new BufferAttribute(data, 4);
      this.bound = null;
    }
    const base = this.narrow ? 2.1 : Math.max(2, Math.min(3.1, width / 520));
    this.material.uniforms.uSize.value = base * this.pixelRatio;
  }

  buffer(name) {
    this.buffers[name] ??= new BufferAttribute(shapes[name](this.count), 4);
    return this.buffers[name];
  }

  // Builds the remaining shapes while the browser is idle, so the first scroll does not stall.
  prepare() {
    const queue = this.names.filter(n => n !== "name");
    const idle = window.requestIdleCallback || (f => setTimeout(f, 60));
    const next = () => {
      const name = queue.shift();
      if (!name || this.disposed) return;
      this.buffer(name);
      idle(next);
    };
    idle(next);
  }

  setStage(stage) {
    this.target = this.calm ? Math.round(stage) : stage;
  }

  setFocus(on) {
    this.focusTarget = on ? 1 : 0;
  }

  setPointer(clientX, clientY) {
    const nx = (clientX / window.innerWidth) * 2 - 1;
    const ny = 1 - (clientY / window.innerHeight) * 2;
    Object.assign(this.pointer, {x: nx * this.halfWidth, y: ny * this.halfHeight, tiltX: nx, tiltY: ny, goal: 1});
  }

  releasePointer() {
    this.pointer.goal = 0;
  }

  pose(name, place, turn) {
    const {yaw = 0, pitch = 0, sway = 0, size = 1, motion = 0, place: where = "side"} = POSES[name];
    const {halfWidth: w, halfHeight: h} = this;
    const live = this.calm ? 0 : 1;
    turn.set(
      yaw + (Math.sin(this.time * 0.35) * sway + this.pointer.tiltX * 0.14) * live,
      pitch - this.pointer.tiltY * 0.08 * live,
      motion
    );
    // The headline scrolls away with the page, so it never crosses the text below it.
    if (where === "hero") place.set(0, h * ((this.stacked ? 0.3 : 0.2) + (2 * this.scroll) / window.innerHeight), 0, w * (this.stacked ? 0.88 : 0.91));
    else if (where === "full") place.set(0, 0, 0, Math.max(1.4, w * 0.45));
    else if (where === "floor") place.set(0, -h * 0.8, 0.5, Math.max(w * 1.35, h * 1.5));
    else if (this.narrow) place.set(0, h * (0.4 + this.focus * 0.21), 0, Math.min(w * 0.8, h * 0.37) * size * (1 - this.focus * 0.52));
    else place.set(w * (0.47 + this.focus * 0.05), 0, 0, Math.min(w * 0.4, h * 0.74) * size * (1 + this.focus * 0.05));
  }

  // delta: seconds since the last frame.
  frame(delta) {
    const dt = Math.min(delta, 0.05);
    const u = this.material.uniforms;
    const p = this.pointer;
    if (this.calm) {
      // No travel: fade out, swap, fade in.
      const changing = this.stage !== this.target;
      this.fade = Math.max(0, Math.min(1, this.fade + (changing ? -dt : dt) * 5));
      if (changing && this.fade === 0) this.stage = this.target;
      this.focus = this.focusTarget;
    } else {
      this.time += dt;
      this.stage += (this.target - this.stage) * (1 - Math.exp(-dt * 7));
      if (Math.abs(this.target - this.stage) < 0.0005) this.stage = this.target;
      this.focus += (this.focusTarget - this.focus) * (1 - Math.exp(-dt * 5));
      p.strength += (p.goal - p.strength) * (1 - Math.exp(-dt * 6));
    }

    const index = Math.min(Math.floor(this.stage), this.names.length - 1);
    const from = this.names[index];
    const to = this.names[Math.min(index + 1, this.names.length - 1)];
    if (this.bound !== index) {
      this.geometry.setAttribute("aFrom", this.buffer(from));
      this.geometry.setAttribute("aTo", this.buffer(to));
      this.bound = index;
    }
    this.pose(from, u.uPlaceFrom.value, u.uTurnFrom.value);
    this.pose(to, u.uPlaceTo.value, u.uTurnTo.value);
    u.uMix.value = this.stage - index;
    u.uTime.value = this.time;
    u.uOpacity.value = this.fade;
    u.uPointer.value.set(p.x, p.y, p.strength);
    this.renderer.render(this.scene, this.camera);
    this.adapt(delta);
  }

  // On slow devices, lower the resolution first and then the number of points.
  adapt(delta) {
    this.slowFrames = delta > 0.03 && delta < 0.5 ? this.slowFrames + 1 : Math.max(0, this.slowFrames - 2);
    if (this.slowFrames < 45) return;
    this.slowFrames = 0;
    if (this.pixelRatio > 1) {
      this.pixelRatio = 1;
      this.resize();
    } else {
      const now = Math.min(this.geometry.drawRange.count, this.count);
      if (now > 5000) this.geometry.setDrawRange(0, Math.round(now * 0.7));
    }
  }

  dispose() {
    this.disposed = true;
    this.geometry.dispose();
    this.material.dispose();
    this.renderer.dispose();
  }
}
