// One person at a time: who it is, and how to draw them. `paint` is undefined while the 3D figure loads, null when this phone cannot show it.
let now = {name: null};
const listeners = new Set();

function set(one, paint) {
  one.paint = paint;
  if (one === now) for (const listener of listeners) listener();
}

async function get(url) {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${url}: ${answer.status}`);
  return answer;
}

// The pictures hold plain numbers, so the browser must not adapt their colours to the screen.
const picture = async url => createImageBitmap(await (await get(url)).blob(), {colorSpaceConversion: "none", premultiplyAlpha: "none"});

export async function openStage(name) {
  // Old phones and browsers without 3D show the still pictures instead.
  if (!document.createElement("canvas").getContext("webgl2")) return null;
  const [{makePainter, readBody}, body, relief, skin] = await Promise.all([
    import("./stage.js"), get(`/${name}/body.bin`).then(answer => answer.arrayBuffer()), picture(`/${name}/relief.webp`), picture(`/${name}/skin.webp`)
  ]);
  return makePainter(readBody(body), {relief, skin}, name);
}

async function load(one) {
  try {
    const stage = await openStage(one.name);
    if (!stage) return set(one, null);
    // Someone else was picked in the meantime.
    if (one !== now) return stage.close();
    one.close = stage.close;
    // A phone may take the graphics memory away. The still pictures stand in until it gives it back, if it ever does.
    stage.renderer.domElement.addEventListener("webglcontextlost", () => set(one, null));
    stage.renderer.domElement.addEventListener("webglcontextrestored", () => set(one, (...view) => stage.paint(...view)));
    set(one, stage.paint);
  } catch {
    one.failed = true;
    set(one, null);
  }
}

// The 3D figure is a big download, so it loads when the first screen needs it.
export function loadPainter(name) {
  if (now.name !== name || now.failed) {
    const old = now;
    now = {name};
    now.loading = load(now);
    old.close?.();
  }
  return now.loading;
}

export function subscribePainter(name, listener) {
  listeners.add(listener);
  loadPainter(name);
  return () => listeners.delete(listener);
}

export const getPainter = name => now.name === name ? now.paint : undefined;
