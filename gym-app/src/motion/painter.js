let ready = null;

async function start() {
  // Old phones and browsers without 3D show the still pictures instead.
  if (!document.createElement("canvas").getContext("webgl2")) return null;
  const [{makePainter, readBody}, body, picture] = await Promise.all([
    import("./stage.js"),
    get("/body.bin").then(answer => answer.arrayBuffer()),
    get("/body.webp").then(answer => answer.blob()).then(createImageBitmap)
  ]);
  return makePainter(readBody(body), picture).paint;
}

async function get(url) {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${url}: ${answer.status}`);
  return answer;
}

// The 3D figure is a big download, so it loads once, when the first screen needs it. Null means it cannot run here.
export function loadPainter() {
  ready ??= start().catch(() => {
    ready = null;
    return null;
  });
  return ready;
}
