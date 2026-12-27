import {DEFAULT_TEMPLATES, TEMPLATE_KINDS} from "../shared/messages.js";
import {cleanPhone, plainDigits} from "../shared/phone.js";
import {sessionAnswer} from "./session-answer.js";
import {line, paragraph, parse, z} from "./validate.js";

const body = z.object({
  gymName: line(80, "Enter the gym's name."),
  // A landline is fine here, unlike for members.
  gymPhone: line(20).transform(text => cleanPhone(text) ?? plainDigits(text))
    .refine(text => /^$|^[+\d][\d ()-]{5,19}$/.test(text), {error: "Enter a valid phone number."}),
  upiId: line(100).refine(text => /^$|^[\w.-]{2,}@[a-z][a-z0-9.-]+$/i.test(text), {error: "A UPI ID looks like this: name@bank"}),
  upiName: line(80),
  templates: z.object(Object.fromEntries(TEMPLATE_KINDS.map(kind => [kind, paragraph(1000).optional()])), {error: "The messages are not valid."})
}).partial();

export async function saveSettings(ctx) {
  const values = parse(body, ctx.body);
  // An emptied message goes back to the built-in one.
  const templates = values.templates &&
    JSON.stringify(Object.fromEntries(Object.entries(values.templates).filter(([kind, text]) => text && text !== DEFAULT_TEMPLATES[kind])));
  const cleared = JSON.stringify(Object.keys(values.templates ?? {}));
  await ctx.db.query(
    `update settings set gym_name = coalesce($1, gym_name), gym_phone = coalesce($2, gym_phone), upi_id = coalesce($3, upi_id),
       upi_name = coalesce($4, upi_name),
       templates = (templates - array(select jsonb_array_elements_text($6::jsonb))) || coalesce($5::jsonb, '{}'::jsonb)
     where id = 1`,
    [values.gymName ?? null, values.gymPhone ?? null, values.upiId ?? null, values.upiName ?? null, templates ?? null, cleared]
  );
  return sessionAnswer(ctx);
}
