// Draws public/moves/<man|woman>/<exercise>.webp, one picture of the 3D figure for each exercise, and one for each photo pose.
// Run: node tools/stills.mjs   (needs Playwright with Chromium). Run it again when a pose or the body changes.
import {mkdirSync, writeFileSync} from "node:fs";
import {openFigure} from "./browser.mjs";

const SIZE = 400;
// A picture is drawn larger and then made smaller, which gives clean edges.
const LARGE = 2;

async function draw(name) {
  const folder = new URL(`../public/moves/${name}/`, import.meta.url);
  mkdirSync(folder, {recursive: true});
  const pictures = await openFigure(name, page => page.evaluate(async ({size, large}) => {
    const {MOVES, POSE, viewOf} = await import("/src/motion/moves.js");
    const [big, small] = [large, 1].map(times => Object.assign(document.createElement("canvas"), {width: size * times, height: size * times}).getContext("2d"));
    big.setTransform(large, 0, 0, large, 0, 0);
    small.imageSmoothingQuality = "high";
    const poses = Object.entries({front: 90, side: 0, back: 270}).map(([side, yaw]) => [`pose-${side}`, {...POSE, view: "side", side: [yaw, 4]}]);
    return [...Object.entries(MOVES), ...poses].map(([id, move]) => {
      const [yaw, pitch] = viewOf(move, move.view ?? "side");
      window.figure.paint(big, size, size, move, {at: move.hold ? 0 : 0.92, effort: 1, yaw, pitch, room: 0.96});
      small.clearRect(0, 0, size, size);
      small.drawImage(big.canvas, 0, 0, size, size);
      return [id, small.canvas.toDataURL("image/webp", 0.82).split(",")[1]];
    });
  }, {size: SIZE, large: LARGE}));
  let bytes = 0;
  for (const [id, data] of pictures) {
    const file = Buffer.from(data, "base64");
    bytes += file.length;
    writeFileSync(new URL(`${id}.webp`, folder), file);
  }
  console.log(name, pictures.length, "pictures,", Math.round(bytes / 1024), "KB");
}

await Promise.all(["man", "woman"].map(draw));
