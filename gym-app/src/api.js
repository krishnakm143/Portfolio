import {pickComparisons, photoStats} from "./logic/checkin.js";
import {getPhoto, toDataUrl} from "./photos.js";
import {getState, update} from "./store.js";

const base64 = async blob => (await toDataUrl(blob)).split(",")[1];

async function group(checkin, when) {
  const poses = {};
  for (const pose of checkin.poses) {
    const blob = await getPhoto(checkin.id, pose);
    if (blob) poses[pose] = await base64(blob);
  }
  return poses.front ? {when, date: checkin.date, poses} : null;
}

async function ask(state, checkin) {
  const groups = (await Promise.all([
    group(checkin, "now"),
    ...pickComparisons(state.checkins, checkin).map(({checkin: older, when}) => group(older, when))
  ])).filter(Boolean);
  if (groups[0]?.when !== "now" || groups.length < 2) {
    return {error: "Compare karne ke liye purani photo nahi mili."};
  }
  const {goal, weeks, weightChange, liftChanges, workoutsPerWeek} = photoStats(state, checkin);
  let response;
  try {
    response = await fetch("/api/checkin", {
      method: "POST",
      headers: {"content-type": "application/json", "x-access-code": state.settings.accessCode},
      body: JSON.stringify({consent: true, adult: true, stats: {goal, weeks, weightChange, liftChanges, workoutsPerWeek}, groups}),
      signal: AbortSignal.timeout(65_000)
    });
  } catch {
    return {error: "Internet nahi mila ya time zyada lag gaya. Photos saved hain, baad mein phir try karo."};
  }
  const body = await response.json().catch(() => null);
  if (response.ok && body?.status) return {result: body};
  return {error: body?.message ?? "AI check abhi nahi chal raha. Photos saved hain, baad mein phir try karo."};
}

// The photos are already saved in the phone, so whatever goes wrong here can be tried again.
export async function runPhotoCheck(checkinId) {
  const state = getState();
  const checkin = state.checkins.find(item => item.id === checkinId);
  if (!checkin) return;
  const {result = null, error = null} = await ask(state, checkin).catch(() => ({error: "Photo padhi nahi gayi. Phir try karo."}));
  update(now => ({
    ...now,
    checkins: now.checkins.map(item => item.id === checkinId ? {...item, result: result ?? item.result, resultError: error} : item)
  }));
}
