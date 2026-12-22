import * as THREE from "three";
import {cameraAt} from "../tour/path";
import {buildHouse} from "./build";

const OUT_FOG = "#1d1590";
const IN_FOG = "#120b6e";

// The 3D house. App code sets `stage` (a fractional index into the stops) and calls frame().
export class House {
  constructor(canvas, keys, content, {calm = false, onFlash = () => {}} = {}) {
    this.keys = keys;
    this.calm = calm;
    this.onFlash = onFlash;
    this.stage = 0;
    this.target = 0;
    this.intro = calm ? 1 : 0;
    this.pointer = new THREE.Vector2();
    this.pointerTarget = new THREE.Vector2();
    this.time = 0;
    this.lastRender = -1;

    const small = Math.min(window.innerWidth, window.innerHeight) < 600;
    this.renderer = new THREE.WebGLRenderer({canvas, antialias: !small, alpha: true, powerPreference: "high-performance"});
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(OUT_FOG, 26, 140);
    this.camera = new THREE.PerspectiveCamera(48, 1, 0.05, 600);

    this.hemi = new THREE.HemisphereLight("#8f9bff", "#0e0a4a", 0.9);
    this.moonLight = new THREE.DirectionalLight("#c2ccff", 1.3);
    this.moonLight.position.set(-30, 40, 30);
    this.scene.add(this.hemi, this.moonLight);

    this.world = buildHouse(this.scene, content);
    this.world.motes.visible = !calm;
    this.look = new THREE.Vector3();
    this.resize();
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.portrait = w / h < 0.95;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, w < 860 ? 1.35 : 2));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = this.portrait ? 62 : 48;
    this.camera.updateProjectionMatrix();
  }

  setPointer(x, y) {
    this.pointerTarget.set((x / window.innerWidth) * 2 - 1, (y / window.innerHeight) * 2 - 1);
  }

  releasePointer() {
    this.pointerTarget.set(0, 0);
  }

  // Lights come on one after another as the page opens.
  lightUp(t) {
    this.world.windows.forEach((w, i) => {
      const local = Math.min(1, Math.max(0, t * 1.6 - i * 0.18));
      w.material.emissiveIntensity = local * (i === 0 ? 1.15 : 0.95);
    });
    this.world.porch.intensity = 9 * Math.min(1, t * 1.4);
  }

  frame(dt) {
    this.time += dt;
    // Calm mode jumps straight to each stop; otherwise ease towards the scroll position.
    this.stage = this.calm ? this.target : this.stage + (this.target - this.stage) * (1 - Math.exp(-dt * 7));
    if (Math.abs(this.target - this.stage) < 1e-4) this.stage = this.target;
    const view = cameraAt(this.stage, this.keys, this.portrait);
    this.lightUp(this.intro);

    this.pointer.lerp(this.pointerTarget, 1 - Math.exp(-dt * 3));
    const sway = this.calm ? 0 : 1;
    const settle = this.calm ? 0 : (1 - this.intro) ** 2;
    const [px, py, pz] = view.pos;
    this.camera.position.set(
      px + this.pointer.x * 0.18 * sway,
      py - this.pointer.y * 0.1 * sway + Math.sin(this.time * 0.7) * 0.015 * sway + settle * 3,
      pz + settle * 6
    );
    this.look.set(...view.look);
    this.camera.lookAt(this.look);

    this.world.hinge.rotation.y = -view.door * 1.65;
    this.world.doorLight.intensity = view.door * 14;
    this.onFlash(view.flash);

    // Fog and moon follow whether we are inside or out.
    const fog = this.scene.fog;
    fog.color.set(view.inside ? IN_FOG : OUT_FOG);
    fog.near = view.inside ? 18 : 26;
    const terrace = this.keys[Math.round(this.stage)] === "terrace" || this.stage > this.keys.indexOf("library");
    const dir = terrace ? new THREE.Vector3(1, 0.32, 0.05) : new THREE.Vector3(-0.42, 0.42, -1);
    dir.normalize().multiplyScalar(220);
    this.world.moon.position.copy(this.camera.position).add(dir);
    this.world.moon.lookAt(this.camera.position);
    this.world.halo.position.copy(this.world.moon.position);

    // The screen you are looking at brightens, as if it woke up.
    this.keys.forEach((key, i) => {
      const screen = this.world.screens[key];
      if (!screen) return;
      const near = Math.max(0, 1 - Math.abs(this.stage - i) * 1.4);
      screen.material.color.setScalar(0.55 + 0.45 * near);
    });
    if (!this.calm) {
      this.world.shield.rotation.y = this.time * 0.6;
      this.world.shield.position.y = 2.55 + Math.sin(this.time * 1.3) * 0.05;
      this.world.motes.position.set(Math.sin(this.time * 0.13) * 0.25, Math.sin(this.time * 0.21) * 0.18, Math.cos(this.time * 0.11) * 0.3);
    }

    // When nothing is moving but the idle drift, 30 frames a second is plenty and saves battery.
    const moving = this.stage !== this.target || this.intro < 1 || this.pointer.distanceToSquared(this.pointerTarget) > 1e-5;
    if (!moving && this.time - this.lastRender < 1 / 30) return;
    this.lastRender = this.time;
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.scene.traverse(o => {
      o.geometry?.dispose();
      const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      mats.forEach(m => {
        m.map?.dispose();
        m.dispose();
      });
    });
    this.renderer.dispose();
  }
}
