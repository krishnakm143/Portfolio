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
  z.string(say("Enter some text here.")).min(need ? 1 : 0, say(need ?? "")).max(max, say(`Keep this under ${max} characters.`))
);

export const paragraph = max => z.preprocess(
  cleaned(tidy),
  z.string(say("Enter some text here.")).max(max, say(`Keep this under ${max} characters.`))
);

export const phone = z.preprocess(
  value => cleanPhone(typeof value === "number" ? String(value) : value) ?? "",
  z.string().min(10, say("Enter a valid 10-digit mobile number."))
);

export const oneOf = (values, message) => z.enum(values, say(message));
export const flag = z.boolean(say("Pick yes or no."));
export const number = (min, max, message) => z.number(say(message)).int(say(message)).min(min, say(message)).max(max, say(message));
export const price = number(0, MAX_RUPEES, "Enter whole rupees, from 0 to 10,00,000.");
export const amount = number(1, MAX_RUPEES, "Enter whole rupees, from 1 to 10,00,000.");
export const id = message => number(1, 2_147_483_647, message);

/** YYYY-MM-DD between two days. */
export const day = (min, max, message = "Pick a valid date.") =>
  z.string(say("Pick a valid date.")).refine(isDay, {...say("Pick a valid date."), abort: true})
    .refine(value => value >= min && value <= max, say(message));

/** Empty text and null both clear the value. */
export const clearable = schema => z.preprocess(value => (blank(value) ? null : value), schema.nullable());

export const requestId = z.string(say("requestId is missing.")).regex(/^[\w-]{8,64}$/, say("requestId is not valid."));
export const reason = line(200, "Enter a reason.");
export const gender = clearable(oneOf(["male", "female", "other"], "Pick one from the list."));
export const birthDate = today => clearable(day("1900-01-01", today, "A birthday cannot be in the future."));
export const joinedOn = today => day("1990-01-01", addDays(today, 366), "That join date does not look right.");
export const followUp = today => clearable(day(today, addDays(today, 731), "Pick today or a later date."));

export const paymentFields = today => ({
  amount,
  method: oneOf(PAYMENT_METHODS, "Pick how they paid."),
  paidOn: day("1990-01-01", today, "The payment date cannot be in the future.").default(today),
  note: line(200)
});

export const membershipBody = today => z.object({
  planId: id("Pick a plan."),
  startsOn: day("1990-01-01", addDays(today, 366), "The start date cannot be more than a year away.").optional(),
  price: price.optional(),
  discount: price.default(0),
  requestId,
  payment: z.object(paymentFields(today), say("The payment is not valid.")).nullish()
}, say("The membership is not valid."));

export const contactBody = today => z.object({
  memberId: id("The member is not valid.").nullish(),
  leadId: id("The enquiry is not valid.").nullish(),
  kind: oneOf(CONTACT_KINDS, "Pick call, WhatsApp or visit."),
  outcome: oneOf(OUTCOMES, "Pick what happened."),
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
  throw new Refusal(400, "invalid", Object.values(fields)[0] ?? "The data is not valid.", {fields});
}

export {z};
