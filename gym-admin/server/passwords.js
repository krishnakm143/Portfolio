import {createHash, randomBytes, scrypt, timingSafeEqual} from "node:crypto";
import {promisify} from "node:util";

const derive = promisify(scrypt);
const COST = {N: 32768, r: 8, p: 3};
const KEY_BYTES = 32;

const run = (password, salt, {N, r, p}, bytes) =>
  derive(password.normalize("NFKC"), salt, bytes, {N, r, p, maxmem: 256 * N * r});

const written = (salt, key) => ["scrypt", COST.N, COST.r, COST.p, salt.toString("base64"), key.toString("base64")].join("$");

export async function hashPassword(password) {
  const salt = randomBytes(16);
  return written(salt, await run(password, salt, COST, KEY_BYTES));
}

/** Matches no password. Checked for unknown usernames, so that they take as long as known ones. */
export const NO_PASSWORD = written(randomBytes(16), randomBytes(KEY_BYTES));

export async function samePassword(password, hash) {
  const [, N, r, p, salt, key] = hash.split("$");
  const expected = Buffer.from(key, "base64");
  const actual = await run(password, Buffer.from(salt, "base64"), {N: Number(N), r: Number(r), p: Number(p)}, expected.length);
  return timingSafeEqual(actual, expected);
}

export const digest = text => createHash("sha256").update(text).digest("hex");
export const newToken = () => randomBytes(32).toString("base64url");
export const sameSecret = (a, b) => timingSafeEqual(Buffer.from(digest(a)), Buffer.from(digest(b)));
