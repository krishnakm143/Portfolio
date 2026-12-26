import {z} from "zod";
import {CONTACT_KINDS, OUTCOMES, PAYMENT_METHODS} from "../shared/contacts.js";
import {addDays, isDay} from "../shared/dates.js";
import {cleanPhone} from "../shared/phone.js";
import {Refusal} from "./http.js";

const say = message => ({error: message});
const MAX_RUPEES = 1_000_000;

// Postgres refuses NUL and half emoji. NFC makes the same Hindi word typed on two keyboards equal.
const tidy = text => text.toWellFormed().normalize("NFC").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim();
const blank = value => value === undefined || value === null || value === "";
const cleaned = clean => value => (blank(value) ? "" : typeof value === "string" ? clean(value) : value);

/** One line of text. With `need`, that message is shown when it is empty. */
export const line = (max, need) => z.preprocess(
  cleaned(text => tidy(text).replace(/\s+/g, " ")),
  z.string(say("Yahan text likhein.")).min(need ? 1 : 0, say(need ?? "")).max(max, say(`${max} akshar se chhota rakhein.`))
);

export const paragraph = max => z.preprocess(
  cleaned(tidy),
  z.string(say("Yahan text likhein.")).max(max, say(`${max} akshar se chhota rakhein.`))
);

export const phone = z.preprocess(
  value => cleanPhone(typeof value === "number" ? String(value) : value) ?? "",
  z.string().min(10, say("10 ank ka sahi mobile number likhein."))
);

export const oneOf = (values, message) => z.enum(values, say(message));
export const flag = z.boolean(say("Haan ya na chunein."));
export const number = (min, max, message) => z.number(say(message)).int(say(message)).min(min, say(message)).max(max, say(message));
export const price = number(0, MAX_RUPEES, "Poore rupaye likhein, 0 se 10,00,000 tak.");
export const amount = number(1, MAX_RUPEES, "Poore rupaye likhein, 1 se 10,00,000 tak.");
export const id = message => number(1, 2_147_483_647, message);

/** YYYY-MM-DD between two days. */
export const day = (min, max, message = "Sahi date chunein.") =>
  z.string(say("Sahi date chunein.")).refine(isDay, {...say("Sahi date chunein."), abort: true})
    .refine(value => value >= min && value <= max, say(message));

/** Empty text and null both clear the value. */
export const clearable = schema => z.preprocess(value => (blank(value) ? null : value), schema.nullable());

export const requestId = z.string(say("requestId chahiye.")).regex(/^[\w-]{8,64}$/, say("requestId sahi nahi hai."));
export const reason = line(200, "Wajah likhein.");
export const gender = clearable(oneOf(["male", "female", "other"], "List mein se chunein."));
export const birthDate = today => clearable(day("1900-01-01", today, "Birthday aage ki date nahi ho sakti."));
export const joinedOn = today => day("1990-01-01", addDays(today, 366), "Join date sahi nahi lag rahi.");
export const followUp = today => clearable(day(today, addDays(today, 731), "Aaj ya aage ki date chunein."));

export const paymentFields = today => ({
  amount,
  method: oneOf(PAYMENT_METHODS, "Payment ka tareeka chunein."),
  paidOn: day("1990-01-01", today, "Payment ki date aage ki nahi ho sakti.").default(today),
  note: line(200)
});

export const membershipBody = today => z.object({
  planId: id("Plan chunein."),
  startsOn: day("1990-01-01", addDays(today, 366), "Shuru ki date ek saal se aage nahi ho sakti.").optional(),
  price: price.optional(),
  discount: price.default(0),
  requestId,
  payment: z.object(paymentFields(today), say("Payment sahi nahi hai.")).nullish()
}, say("Membership sahi nahi hai."));

export const contactBody = today => z.object({
  memberId: id("Member sahi nahi hai.").nullish(),
  leadId: id("Enquiry sahi nahi hai.").nullish(),
  kind: oneOf(CONTACT_KINDS, "Call, WhatsApp ya visit chunein."),
  outcome: oneOf(OUTCOMES, "Kya hua, yeh chunein."),
  note: paragraph(1000),
  nextFollowUpOn: followUp(today)
});

/** Checked and tidied values, without the keys that were not sent. Throws a 400 that names each wrong field. */
export function parse(schema, data) {
  const result = schema.safeParse(data);
  if (result.success) return Object.fromEntries(Object.entries(result.data).filter(([, value]) => value !== undefined));
  const fields = {};
  for (const issue of result.error.issues) {
    if (issue.path.length) fields[issue.path.join(".")] ??= issue.message;
  }
  throw new Refusal(400, "invalid", Object.values(fields)[0] ?? "Data sahi nahi hai.", {fields});
}

export {z};
