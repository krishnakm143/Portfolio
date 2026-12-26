import {addDays} from "../../shared/dates.js";
import {post} from "../data/api.js";
import {saved} from "../data/saved.js";
import {useSession} from "../data/session.jsx";
import {useForm} from "../data/useForm.js";
import {KINDS, OUTCOMES, shortDate} from "../logic/words.js";
import {Button} from "../ui/Button.jsx";
import {Choices, Field, Problem} from "../ui/Field.jsx";
import {useNotice} from "../ui/Notice.jsx";

const QUESTIONS = {call: "Call ke baad kya hua?", whatsapp: "WhatsApp ke baad kya hua?", note: "Kya baat hui?"};
// A lead can join, a member can promise to pay; the other choice would only be in the way.
const hidden = lead => (lead ? "will_pay" : "will_join");

const DAYS = [["", "Zaroorat nahi"], ["tomorrow", "Kal"], ["three", "3 din"], ["week", "1 hafta"], ["date", "Tareekh"]];

const nextDay = ({when, date}, today) => ({tomorrow: addDays(today, 1), three: addDays(today, 3), week: addDays(today, 7), date}[when] || undefined);

export function ContactForm({person, lead = false, via, onClose, draft}) {
  const {today} = useSession();
  const say = useNotice();
  const form = useForm({
    initial: {kind: via === "note" ? "call" : via, outcome: via === "whatsapp" ? "messaged" : "", note: "", when: "", date: ""},
    draft,
    check: values => ({
      outcome: values.outcome ? "" : "Kya hua, ek chunein.",
      date: values.when === "date" && !(values.date >= today) ? "Aaj ya aage ki tareekh chunein." : ""
    }),
    send: values => post("/api/contacts", {
      [lead ? "leadId" : "memberId"]: person.id,
      kind: values.kind,
      outcome: values.outcome,
      note: values.note.trim() || undefined,
      nextFollowUpOn: nextDay(values, today)
    }),
    done(answer, values) {
      const next = nextDay(values, today);
      onClose();
      saved(answer);
      say(`${person.name}: likh liya. ${next ? `Agla call ${shortDate(next)}.` : "Agla call tay nahi."}`);
    }
  });

  function pickOutcome(outcome) {
    // Nobody picked up: tomorrow is the usual next step, still easy to change.
    const when = form.values.when || (outcome === "no_answer" ? "tomorrow" : "");
    form.set({outcome, when});
  }

  return (
    <form className="contact-form" ref={form.formRef} onSubmit={form.submit} noValidate tabIndex={-1}
      aria-label={`${person.name}: ${QUESTIONS[via]}`}>
      {via === "note" && <Choices form={form} name="kind" label="Kaise baat hui" options={KINDS} />}
      <Choices form={form} name="outcome" label={QUESTIONS[via]} options={OUTCOMES.filter(([value]) => value !== hidden(lead))}
        onPick={pickOutcome} />
      <Choices form={form} name="when" label="Agla call kab" options={DAYS} />
      {form.values.when === "date" && <Field form={form} name="date" label="Agle call ki tareekh" type="date" min={today} />}
      <Field form={form} name="note" label="Note" optional maxLength={500} placeholder="Jaise: shaam ko call karna" />
      <Problem form={form} />
      <div className="buttons">
        <Button type="submit" look="primary" busy={form.busy} busyText="Save ho raha hai">Save karein</Button>
        <Button onClick={onClose}>Abhi nahi</Button>
      </div>
    </form>
  );
}
