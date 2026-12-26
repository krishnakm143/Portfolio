import {timingSafeEqual} from "node:crypto";
import {z} from "zod";
import {checkAnswer} from "./ai.js";
import {giveBack, hash, reserve, weekOf} from "./quota.js";

const MAX_BODY = 5.5 * 1024 * 1024;
const MAX_PHOTO = 600 * 1024;
const MIN_CODE = 8;
// Netlify stops the function at 60 seconds. This leaves time to give the use back.
const DEADLINE = 54_000;

const SAVED = "Your photos are saved on your phone.";
const FAILED = {
  busy: "The AI is busy right now. Try again in a little while.",
  setup: "There is a problem with the AI check setup. Tell the person who runs this app.",
  slow: "The AI took too long to answer. Try again in a little while.",
  refused: "The AI could not check these photos. Take them again in gym clothes and good light.",
  failed: "The AI check did not finish. Try again in a little while."
};

function isJpeg(text) {
  if (text.length > Math.ceil(MAX_PHOTO / 3) * 4 || text.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(text)) return false;
  const bytes = Buffer.from(text, "base64");
  return bytes.length <= MAX_PHOTO && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

const photo = z.string().refine(isJpeg);
const stat = z.union([z.string().max(100), z.number()]).nullish();
const request = z.object({
  consent: z.literal(true),
  adult: z.literal(true),
  stats: z.object({
    goal: stat,
    weeks: stat,
    weightChange: stat,
    liftChanges: z.array(z.object({name: z.string().max(80), change: stat})).max(60).nullish(),
    workoutsPerWeek: stat
  }),
  groups: z.array(z.object({
    when: z.enum(["now", "last", "month", "first"]),
    date: z.iso.date(),
    poses: z.strictObject({front: photo, side: photo.optional(), back: photo.optional()})
  })).min(2).max(4).refine(groups => {
    const whens = new Set(groups.map(({when}) => when));
    return whens.size === groups.length && whens.has("now");
  })
});

const reply = (status, body, headers) => Response.json(body, {status, headers: {"cache-control": "no-store", ...headers}});
const fail = (status, error, message, extra) => reply(status, {error, message, ...extra});
// Only a type and a status: error messages can hold photos or codes.
const log = (type, status) => console.error("checkin", {type, status});

const accessCodes = env => (env.ACCESS_CODES ?? "").split(",").map(code => code.trim()).filter(code => code.length >= MIN_CODE);

function weeklyLimit({WEEKLY_LIMIT: text}) {
  return /^\d{1,4}$/.test(text?.trim() ?? "") ? Number(text) : 2;
}

// Compares hashes, and always all of them, so the time taken says nothing about the codes.
function knownCode(given, codes) {
  const digest = Buffer.from(hash(given));
  return codes.reduce((found, code) => timingSafeEqual(digest, Buffer.from(hash(code))) || found, false);
}

// The body as text, or null when it is too big.
async function read(req) {
  if (Number(req.headers.get("content-length")) > MAX_BODY) return null;
  const chunks = [];
  let size = 0;
  for await (const chunk of req.body ?? []) {
    size += chunk.length;
    if (size > MAX_BODY) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export function createCheckin({env, store, ask, now = () => new Date(), deadline = DEADLINE}) {
  return async req => {
    const signal = AbortSignal.timeout(deadline);
    if (req.method !== "POST") {
      return reply(405, {error: "bad_method", message: "This request is not allowed."}, {allow: "POST"});
    }
    const codes = accessCodes(env);
    if (!env.ANTHROPIC_API_KEY || !env.AI_MODEL || !codes.length) {
      log("not_configured");
      return fail(503, "not_ready", "The AI photo check is not switched on yet.");
    }
    const code = (req.headers.get("x-access-code") ?? "").trim();
    if (!knownCode(code, codes)) return fail(401, "bad_code", "That access code is not right. Check it and type it again.");

    let check;
    try {
      const text = await read(req);
      if (text === null) return fail(413, "too_big", "The photos are too big. Take them again and retry.");
      check = request.safeParse(JSON.parse(text));
    } catch {
      check = {success: false};
    }
    if (!check.success) return fail(400, "bad_request", "The photos or details did not arrive properly. Take the photos again and retry.");

    const week = weekOf(now());
    const key = `${week.start}/${hash(code)}`;
    let taken;
    try {
      taken = await reserve(store, key, weeklyLimit(env));
    } catch (error) {
      log(error?.name);
      return fail(503, "not_ready", `The AI check is not working right now. ${SAVED} Try again in a little while.`);
    }
    if (!taken) {
      return fail(429, "limit", "You have used this week's AI checks. You get more next week.", {retryOn: week.next});
    }

    let result = null;
    let kind = "failed";
    try {
      result = checkAnswer(await ask({env, groups: check.data.groups, stats: check.data.stats, signal}));
      if (!result) log("bad_answer");
    } catch (error) {
      kind = error?.kind ?? kind;
      log(error?.type ?? error?.name, error?.status);
    }
    if (result) return reply(200, {...result, left: taken.left});
    await giveBack(store, key).catch(error => log(error?.name));
    return fail(502, "ai_failed", `${FAILED[kind]} ${SAVED}`);
  };
}
