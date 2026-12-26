import {checkBackup} from "./logic/validate.js";
import {fromDataUrl, getPhoto, replacePhotos, toDataUrl} from "./photos.js";
import {getState, update} from "./store.js";

export async function makeBackup(today) {
  const state = getState();
  const photos = [];
  for (const checkin of state.checkins) {
    for (const pose of checkin.poses) {
      const blob = await getPhoto(checkin.id, pose);
      if (blob) photos.push({checkinId: checkin.id, pose, dataUrl: await toDataUrl(blob)});
    }
  }
  // The access code is a key to a paid service, so it stays out of a file that may get shared.
  const safe = {...state, settings: {...state.settings, accessCode: ""}};
  return new Blob([JSON.stringify({app: "agla-rep", version: 1, exportedOn: today, state: safe, photos})], {type: "application/json"});
}

export function download(blob, name) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

export async function readBackup(file) {
  let json;
  try {
    json = JSON.parse(await file.text());
  } catch {
    return {ok: false, error: "Ye file Agla Rep ka backup nahi hai."};
  }
  return checkBackup(json);
}

// Photos go first: if they fail, the current logs are still untouched.
export async function restoreBackup({state, photos}) {
  await replacePhotos(photos.map(({checkinId, pose, dataUrl}) => ({checkinId, pose, blob: fromDataUrl(dataUrl)})));
  const {accessCode} = getState().settings;
  update({...state, settings: {...state.settings, accessCode: accessCode || state.settings.accessCode}});
}
