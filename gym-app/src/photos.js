import {useEffect, useState} from "react";
import {openDB} from "idb";

const WIDTH = 768;
const HEIGHT = 1024;
const MAX_BYTES = 600_000;

let opened;
const db = () => (opened ??= openDB("next-rep-photos", 1, {
  upgrade: base => base.createObjectStore("photos")
}).catch(error => {
  opened = undefined;
  throw error;
}));

const key = (checkinId, pose) => `${checkinId}/${pose}`;

export async function savePhotos(checkinId, photos) {
  const tx = (await db()).transaction("photos", "readwrite");
  await Promise.all([...Object.entries(photos).map(([pose, blob]) => tx.store.put(blob, key(checkinId, pose))), tx.done]);
}

export async function getPhoto(checkinId, pose) {
  return (await db()).get("photos", key(checkinId, pose));
}

export async function deletePhotos(checkinId) {
  const tx = (await db()).transaction("photos", "readwrite");
  await Promise.all([...["front", "side", "back"].map(pose => tx.store.delete(key(checkinId, pose))), tx.done]);
}

export async function clearPhotos() {
  await (await db()).clear("photos");
}

export async function replacePhotos(list) {
  const tx = (await db()).transaction("photos", "readwrite");
  await Promise.all([tx.store.clear(), ...list.map(({checkinId, pose, blob}) => tx.store.put(blob, key(checkinId, pose))), tx.done]);
}

export function usePhoto(checkinId, pose) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    let live = true;
    let made = null;
    setUrl(null);
    if (checkinId) {
      getPhoto(checkinId, pose).then(blob => {
        if (!live || !blob) return;
        made = URL.createObjectURL(blob);
        setUrl(made);
      }).catch(() => {});
    }
    return () => {
      live = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [checkinId, pose]);
  return url;
}

// Redrawing on a canvas crops to 3:4, shrinks the file and drops hidden data such as the location.
export async function prepareImage(source) {
  const image = source instanceof Blob ? await createImageBitmap(source, {imageOrientation: "from-image"}) : source;
  const width = image.videoWidth ?? image.width;
  const height = image.videoHeight ?? image.height;
  if (!width || !height) throw new Error("empty image");
  const scale = Math.min(width / WIDTH, height / HEIGHT);
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  canvas.getContext("2d").drawImage(
    image,
    (width - WIDTH * scale) / 2, (height - HEIGHT * scale) / 2, WIDTH * scale, HEIGHT * scale,
    0, 0, WIDTH, HEIGHT
  );
  image.close?.();
  for (const quality of [0.84, 0.7, 0.55, 0.4]) {
    const blob = await new Promise(done => canvas.toBlob(done, "image/jpeg", quality));
    if (blob && blob.size <= MAX_BYTES) return blob;
  }
  throw new Error("image too big");
}

export function toDataUrl(blob) {
  return new Promise((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(reader.result);
    reader.onerror = () => fail(reader.error);
    reader.readAsDataURL(blob);
  });
}

export function fromDataUrl(url) {
  const bytes = Uint8Array.from(atob(url.slice(url.indexOf(",") + 1)), char => char.charCodeAt(0));
  return new Blob([bytes], {type: "image/jpeg"});
}
