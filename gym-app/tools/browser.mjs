// Opens the 3D figure in a browser for the tools that draw it. `use` gets the page, `window.figure` there is what makePainter returns.
import {createRequire} from "node:module";
import {createServer} from "vite";

const {chromium} = createRequire(import.meta.url)("playwright");

export async function openFigure(name, use) {
  const server = await createServer({
    configFile: false, root: new URL("..", import.meta.url).pathname, server: {watch: null, hmr: false}, logLevel: "error",
    optimizeDeps: {include: ["three", "three/addons/utils/BufferGeometryUtils.js"]}
  });
  await server.listen();
  const home = server.resolvedUrls.local[0];
  const browser = await chromium.launch({args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]});
  try {
    const page = await browser.newPage();
    page.on("pageerror", error => console.error(error.message));
    await page.goto(`${home}icon.svg`);
    await page.goto(`${home}tools/blank.html`);
    await page.evaluate(async who => {
      const {openStage} = await import("/src/motion/painter.js");
      window.figure = await openStage(who);
    }, name);
    return await use(page);
  } finally {
    await browser.close();
    await server.close();
  }
}
