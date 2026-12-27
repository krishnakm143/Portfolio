// Finds the camera angle that shows the main muscle of every exercise best and writes src/motion/shots.js.
// Run: node tools/angles.mjs   (needs Playwright with Chromium). Run it again when a pose or the equipment changes.
import {readFileSync, writeFileSync} from "node:fs";
import {openFigure} from "./browser.mjs";

const file = new URL("../src/motion/shots.js", import.meta.url);
const PARTS = 3;

const lists = await Promise.all(Array.from({length: PARTS}, (_, part) => openFigure("man", page => page.evaluate(async ({part, parts}) => {
  const {MOVES, viewOf} = await import("/src/motion/moves.js");
  const {regionOf} = await import("/src/motion/director.js");
  const size = 110;
  const canvas = Object.assign(document.createElement("canvas"), {width: size, height: size});
  const ctx = canvas.getContext("2d", {willReadFrequently: true});
  window.figure.renderer.shadowMap.enabled = false;
  const red = (move, view, work) => {
    window.figure.paint(ctx, size, size, move, {...view, work});
    return ctx.getImageData(0, 0, size, size).data;
  };
  return Object.entries(MOVES).filter((_, i) => i % parts === part).map(([id, move]) => {
    const [main] = viewOf(move, move.view ?? "side");
    let best = [0, 0, -1];
    for (let turn = -160; turn <= 180; turn += 20) for (const pitch of [6, 20]) {
      const view = {at: move.hold ? 0 : 0.85, effort: 1, yaw: main + turn, pitch, near: 0.9, region: regionOf(move)};
      const [first, all, plain] = [red(move, view, [move.work[0]]), red(move, view, move.work), red(move, view, [])];
      let seen = 0;
      const lit = (list, i) => Math.abs(list[i] - plain[i]) + Math.abs(list[i + 1] - plain[i + 1]) > 60;
      // The muscles that help count a little, for exercises that hide the main one.
      for (let i = 0; i < plain.length; i += 4) seen += lit(first, i) ? 1 : lit(all, i) ? 0.3 : 0;
      // Less for a long way around the body.
      const worth = seen * (1 - 0.4 * Math.abs(turn) / 180);
      if (worth > best[2]) best = [((main + turn + 180) % 360 + 360) % 360 - 180, pitch, worth];
    }
    return [id, best];
  });
}, {part, parts: PARTS}))));

const all = Object.fromEntries(lists.flat());
const old = readFileSync(file, "utf8");
const lines = Object.entries(all).sort(([a], [b]) => a < b ? -1 : 1).map(([id, [yaw, pitch]]) => `  "${id}": [${Math.round(yaw)}, ${pitch}]`);
writeFileSync(file, `${old.slice(0, old.indexOf("export"))}export const SHOTS = {\n${lines.join(",\n")}\n};\n`);
console.log(Object.entries(all).filter(([, [, , seen]]) => seen < 60).map(([id, [, , seen]]) => `${id} shows little: ${Math.round(seen)}`).join("\n") || "every main muscle is seen well");
