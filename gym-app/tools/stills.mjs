// Draws public/moves/<exercise>.webp, one picture of the 3D figure for each exercise, and one for each photo pose.
// Run: node tools/stills.mjs   (needs Playwright with Chromium). Run it again when a pose or the body changes.
import {mkdirSync, writeFileSync} from "node:fs";
import {createRequire} from "node:module";
import {createServer} from "vite";

const {chromium} = createRequire(import.meta.url)("playwright");
const SIZE = 400;
const folder = new URL("../public/moves/", import.meta.url);
mkdirSync(folder, {recursive: true});

const server = await createServer({configFile: false, root: new URL("..", import.meta.url).pathname, server: {port: 5198, watch: null}, optimizeDeps: {include: ["three", "three/addons/environments/RoomEnvironment.js"]}, logLevel: "error"});
await server.listen();
const browser = await chromium.launch({args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]});
try {
  const page = await browser.newPage();
  await page.goto("http://localhost:5198/icon.svg");
  await page.goto("http://localhost:5198/tools/blank.html");
  const pictures = await page.evaluate(async size => {
    const {MOVES, POSE, viewOf} = await import("/src/motion/moves.js");
    const {loadPainter} = await import("/src/motion/painter.js");
    const paint = await loadPainter();
    const canvas = Object.assign(document.createElement("canvas"), {width: size, height: size});
    const poses = Object.entries({front: 90, side: 0, back: 270}).map(([name, yaw]) => [`pose-${name}`, {...POSE, view: name, views: {[name]: [yaw, 4]}}]);
    return [...Object.entries(MOVES), ...poses].map(([id, move]) => {
      const [yaw, pitch] = move.views?.[move.view] ?? viewOf(move, move.view ?? "side");
      paint(canvas.getContext("2d"), size, size, move, {at: move.hold ? 0 : 0.92, effort: 1, yaw, pitch, trail: false, room: 0.96});
      return [id, canvas.toDataURL("image/webp", 0.82).split(",")[1]];
    });
  }, SIZE);
  let bytes = 0;
  for (const [id, data] of pictures) {
    const file = Buffer.from(data, "base64");
    bytes += file.length;
    writeFileSync(new URL(`${id}.webp`, folder), file);
  }
  console.log(pictures.length, "pictures,", Math.round(bytes / 1024), "KB");
} finally {
  await browser.close();
  await server.close();
}
