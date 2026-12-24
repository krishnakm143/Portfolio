import * as THREE from "three";

const W = 640, H = 400;
// open: eye height; happy: curved eyes; slant: angry lids; one: second eye narrower; mouth: 0 none, 1 smile, 2 sound wave, 3 pulse, 4 flat
const FACES = {
  plain: {open: 1, happy: 0, slant: 0, one: 0, mouth: 1, color: "#fff3e6"},
  happy: {open: 1, happy: 1, slant: 0, one: 0, mouth: 1, color: "#fff3e6"},
  love: {open: 1, happy: 0, slant: 0, one: 0, mouth: 3, heart: 1, color: "#ff9db5"},
  think: {open: 0.32, happy: 0, slant: 0, one: 0, mouth: 5, color: "#d3c6ff"},
  sing: {open: 1, happy: 1, slant: 0, one: 0, mouth: 2, color: "#fff3e6"},
  doubt: {open: 0.95, happy: 0, slant: 0, one: 0.62, mouth: 4, color: "#ffd96b"},
  calm: {open: 0.1, happy: 0, slant: 0, one: 0, mouth: 4, color: "#d3c6ff"},
  angry: {open: 0.85, happy: 0, slant: 1, one: 0, mouth: 4, color: "#ff5a45"}
};

export class Face {
  constructor() {
    this.el = document.createElement("canvas");
    this.el.width = W; this.el.height = H;
    this.c = this.el.getContext("2d");
    this.texture = new THREE.CanvasTexture(this.el);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    this.now = {...FACES.plain};
    this.color = new THREE.Color(this.now.color);
    this.blink = 0; this.next = 2.2;
  }

  draw(name, t, dt, look, ease) {
    const c = this.c, f = FACES[name] ?? FACES.plain, n = this.now;
    for (const k of ["open", "happy", "slant", "one"]) n[k] += (f[k] - n[k]) * ease;
    this.color.lerp(new THREE.Color(f.color), ease);
    this.next -= dt;
    if (this.next < 0) { this.blink = 1; this.next = 1.6 + Math.random() * 3.4; }
    this.blink = Math.max(0, this.blink - dt * 5.500);
    const shut = Math.sin(this.blink * Math.PI);

    c.fillStyle = "#120a07"; c.fillRect(0, 0, W, H);
    c.fillStyle = c.strokeStyle = `#${this.color.getHexString()}`;
    c.lineCap = c.lineJoin = "round"; c.lineWidth = 26;
    c.save(); c.translate(W / 2 + look.x * 70, H / 2 - 28 - look.y * 60);
    for (const s of [-1, 1]) {
      c.save(); c.translate(s * 128, 0);
      const h = Math.max(12, 150 * n.open * (1 - shut * 0.92) * (s > 0 ? 1 - n.one : 1));
      if (f.heart) {
        const k = 1 + Math.max(0, Math.sin(t * 5.2)) * 0.13; c.scale(k, k);
        c.beginPath(); c.moveTo(0, 62); c.bezierCurveTo(-105, -10, -62, -86, 0, -34); c.bezierCurveTo(62, -86, 105, -10, 0, 62); c.fill();
      } else if (n.happy > 0.5) {
        c.beginPath(); c.arc(0, 34, 56, Math.PI * 1.08, Math.PI * 1.92); c.stroke();
      } else {
        c.beginPath(); c.roundRect(-42, -h / 2, 84, h, Math.min(42, h / 2)); c.fill();
        if (n.slant > 0.03) { c.fillStyle = "#120a07"; c.beginPath(); c.moveTo(-60, -90); c.lineTo(60, -90); c.lineTo(60, -76 + (s < 0 ? 72 : 0) * n.slant); c.lineTo(-60, -76 + (s > 0 ? 72 : 0) * n.slant); c.fill(); c.fillStyle = c.strokeStyle; }
      }
      c.restore();
    }
    c.translate(0, 122); c.lineWidth = 15; c.beginPath();
    if (f.mouth === 1) c.arc(0, -26, 34, 0.35, Math.PI - 0.35);
    if (f.mouth === 2) for (let i = -6; i <= 6; i++) { const a = 8 + 30 * Math.abs(Math.sin(t * 9 + i * 1.7) * Math.cos(t * 3.1 + i)); c.moveTo(i * 24, -a); c.lineTo(i * 24, a); }
    if (f.mouth === 3) for (let x = -190; x <= 190; x += 5) { const u = ((x + 190) / 190 + t * 0.9) % 1; c.lineTo(x, u > 0.45 && u < 0.6 ? -46 * Math.sin((u - 0.45) / 0.15 * Math.PI * 2) : 0); }
    if (f.mouth === 4) { c.moveTo(-34, 0); c.lineTo(34, 0); }
    if (f.mouth === 5) for (let i = -1; i <= 1; i++) { const y = -14 * Math.max(0, Math.sin(t * 4 - i)); c.moveTo(i * 44, y); c.lineTo(i * 44 + 0.1, y); }
    c.stroke(); c.restore();
    this.texture.needsUpdate = true;
  }
}
