import * as THREE from "three";

export const C = {
  ultramarine: "#1a12a0",
  deep: "#110a73",
  ice: "#e9f1ff",
  marigold: "#ffb224",
  periwinkle: "#b3bdff",
  night: "#0c0758"
};
const FONT = '"Archivo Variable", Archivo, system-ui, sans-serif';

function canvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")];
}

function texture(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function setFont(ctx, weight, size, stretch = "normal") {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fontStretch = stretch;
}

function fit(ctx, text, weight, size, maxWidth, stretch = "expanded") {
  let s = size;
  do {
    setFont(ctx, weight, s, stretch);
    s -= 4;
  } while (ctx.measureText(text).width > maxWidth && s > 12);
}

// The drawings on project screens. Each draws into a box at (x, y) of size w by h.
const GLYPHS = {
  glucose(ctx, x, y, w, h) {
    ctx.beginPath();
    for (let i = 0; i <= 60; i += 1) {
      const u = i / 60;
      const v = 0.55 - 0.32 * Math.exp(-((u - 0.3) ** 2) / 0.006) - 0.18 * Math.exp(-((u - 0.72) ** 2) / 0.01) + 0.03 * Math.sin(u * 30);
      ctx.lineTo(x + u * w, y + v * h + h * 0.2);
    }
    ctx.stroke();
    ctx.globalAlpha = 0.35;
    ctx.fillRect(x, y + h * 0.42, w, h * 0.22);
    ctx.globalAlpha = 1;
  },
  molecule(ctx, x, y, w, h) {
    const r = h * 0.17;
    const centres = [[0.32, 0.45], [0.32 + 0.173 * 1.5, 0.45 - 0.1 * 1.5], [0.32 + 0.173 * 1.5, 0.45 + 0.2 * 1.5 - 0.15]];
    centres.forEach(([cx, cy]) => {
      ctx.beginPath();
      for (let k = 0; k < 6; k += 1) {
        const a = Math.PI / 6 + (k * Math.PI) / 3;
        ctx.lineTo(x + cx * w + Math.cos(a) * r, y + cy * h + Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.stroke();
    });
    ctx.beginPath();
    ctx.arc(x + w * 0.85, y + h * 0.3, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
  },
  seating(ctx, x, y, w, h) {
    for (let row = 0; row < 5; row += 1) {
      const n = 7 + row * 2;
      for (let k = 0; k < n; k += 1) {
        const a = Math.PI * (0.15 + (0.7 * k) / (n - 1));
        const rad = h * (0.3 + row * 0.13);
        ctx.globalAlpha = (k + row) % 5 === 0 ? 1 : 0.45;
        ctx.beginPath();
        ctx.arc(x + w / 2 - Math.cos(a) * rad * 1.4, y + h * 0.05 + Math.sin(a) * rad, h * 0.035, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  },
  trace(ctx, x, y, w, h) {
    const rows = [[0, 1], [0.05, 0.35], [0.1, 0.2], [0.4, 0.3], [0.45, 0.12], [0.72, 0.26]];
    rows.forEach(([s, len], i) => {
      ctx.globalAlpha = i === 4 ? 1 : 0.75;
      ctx.fillRect(x + s * w, y + i * h * 0.16, len * w, h * 0.1);
    });
    ctx.globalAlpha = 1;
  },
  json(ctx, x, y, w, h) {
    ctx.font = `700 ${h * 0.16}px ui-monospace, monospace`;
    ["{", '  "tool": "get_order",', '  "args": {"id": 4812}', "}"].forEach((line, i) => ctx.fillText(line, x, y + h * (0.18 + i * 0.22)));
  },
  drift(ctx, x, y, w, h) {
    const curve = (mu, alpha) => {
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      for (let i = 0; i <= 60; i += 1) {
        const u = i / 60;
        ctx.lineTo(x + u * w, y + h * 0.95 - Math.exp(-((u - mu) ** 2) / 0.012) * h * 0.85);
      }
      ctx.stroke();
    };
    curve(0.38, 0.45);
    curve(0.6, 1);
    ctx.globalAlpha = 1;
  },
  chat(ctx, x, y, w, h) {
    const bubble = (bx, by, bw, bh, fill) => {
      ctx.beginPath();
      ctx.roundRect(x + bx * w, y + by * h, bw * w, bh * h, h * 0.08);
      fill ? ctx.fill() : ctx.stroke();
    };
    bubble(0, 0.05, 0.55, 0.26, false);
    bubble(0.35, 0.4, 0.65, 0.26, true);
    bubble(0, 0.75, 0.4, 0.22, false);
  },
  loop(ctx, x, y, w, h) {
    ctx.beginPath();
    ctx.arc(x + w * 0.5, y + h * 0.5, h * 0.4, 0.3, Math.PI * 2 - 0.3);
    ctx.stroke();
    ctx.beginPath();
    const y0 = y + h * 0.5;
    [[0.2, 0], [0.38, 0], [0.45, -0.3], [0.53, 0.25], [0.6, 0], [0.8, 0]].forEach(([u, v]) => ctx.lineTo(x + u * w, y0 + v * h));
    ctx.stroke();
  },
  checklist(ctx, x, y, w, h) {
    ["met", "met", "unknown", "not met"].forEach((state, i) => {
      const yy = y + i * h * 0.26;
      ctx.globalAlpha = state === "unknown" ? 0.5 : 1;
      ctx.strokeRect(x, yy, h * 0.16, h * 0.16);
      if (state === "met") ctx.fillRect(x + h * 0.04, yy + h * 0.04, h * 0.08, h * 0.08);
      ctx.fillRect(x + h * 0.26, yy + h * 0.06, w * (0.75 - i * 0.08), h * 0.05);
    });
    ctx.globalAlpha = 1;
  }
};

// A screen: dark glass, the project's drawing in marigold and its name in ice.
export function screenTexture(project, small = false) {
  const W = small ? 640 : 1024, H = Math.round(W * 0.625);
  const [c, ctx] = canvas(W, H);
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, "#160e8c");
  g.addColorStop(1, C.night);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = C.marigold;
  ctx.fillStyle = C.marigold;
  ctx.lineWidth = W * 0.008;
  ctx.lineJoin = ctx.lineCap = "round";
  GLYPHS[project.glyph]?.(ctx, W * 0.08, H * 0.1, W * 0.84, H * 0.42);
  ctx.fillStyle = C.ice;
  const name = project.lines.join(" ");
  fit(ctx, name, 800, H * 0.17, W * 0.84);
  ctx.fillText(name, W * 0.08, H * 0.8);
  ctx.fillStyle = C.periwinkle;
  setFont(ctx, 500, H * 0.06);
  ctx.fillText(project.kind, W * 0.08, H * 0.91);
  return texture(c);
}

// A framed print in the hallway for one job.
export function jobTexture(job) {
  const [c, ctx] = canvas(768, 1024);
  ctx.fillStyle = C.ice;
  ctx.fillRect(0, 0, 768, 1024);
  ctx.fillStyle = C.ultramarine;
  ctx.fillRect(0, 0, 768, 560);
  ctx.fillStyle = C.marigold;
  ctx.beginPath();
  ctx.arc(560, 210, 120, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = C.ice;
  fit(ctx, job.dates.split(" – ")[0], 800, 120, 640);
  ctx.fillText(job.dates.split(" – ")[0], 64, 500);
  ctx.fillStyle = C.deep;
  fit(ctx, job.company, 800, 76, 640, "semi-expanded");
  ctx.fillText(job.company, 64, 680);
  setFont(ctx, 500, 44);
  ctx.fillText(job.role, 64, 760, 640);
  ctx.fillStyle = C.ultramarine;
  setFont(ctx, 500, 36);
  ctx.fillText(job.dates, 64, 830, 640);
  return texture(c);
}

export function plateTexture(text) {
  const [c, ctx] = canvas(512, 192);
  ctx.fillStyle = C.deep;
  ctx.fillRect(0, 0, 512, 192);
  ctx.fillStyle = C.marigold;
  fit(ctx, text, 800, 84, 440);
  ctx.textBaseline = "middle";
  ctx.fillText(text, 36, 100);
  return texture(c);
}

// Soft round dot, used for the moon's halo, lamp glows and dust.
export function glowTexture() {
  const [c, ctx] = canvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.25, "rgba(255,255,255,0.5)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return texture(c);
}

// Wide wooden floor planks.
export function planksTexture() {
  const [c, ctx] = canvas(512, 512);
  const tones = ["#7a5236", "#6e4a31", "#835a3b", "#734d33"];
  for (let i = 0; i < 8; i += 1) {
    ctx.fillStyle = tones[i % 4];
    ctx.fillRect(0, i * 64, 512, 64);
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.fillRect(0, i * 64, 512, 2);
    ctx.fillRect(((i * 197) % 512), i * 64, 2, 64);
  }
  const t = texture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
