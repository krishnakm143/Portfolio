let loading = null;
// Undefined while the 3D figure loads, null when this phone cannot show it.
let painter;
const listeners = new Set();

function set(next) {
  painter = next;
  for (const listener of listeners) listener();
}

async function start() {
  // Old phones and browsers without 3D show the still pictures instead.
  if (!document.createElement("canvas").getContext("webgl2")) return null;
  const [{makePainter, readBody}, body, picture] = await Promise.all([
    import("./stage.js"),
    get("/body.bin").then(answer => answer.arrayBuffer()),
    get("/body.webp").then(answer => answer.blob()).then(createImageBitmap)
  ]);
  const {paint, renderer} = makePainter(readBody(body), picture);
  // A phone may take the graphics memory away. The still pictures stand in until it gives it back, if it ever does.
  renderer.domElement.addEventListener("webglcontextlost", () => set(null));
  renderer.domElement.addEventListener("webglcontextrestored", () => set((...view) => paint(...view)));
  return paint;
}

async function get(url) {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${url}: ${answer.status}`);
  return answer;
}

// The 3D figure is a big download, so it loads once, when the first screen needs it.
export function loadPainter() {
  loading ??= start().then(set, () => {
    loading = null;
    set(null);
  });
  return loading.then(getPainter);
}

export function subscribePainter(listener) {
  listeners.add(listener);
  loadPainter();
  return () => listeners.delete(listener);
}

export const getPainter = () => painter;
