import {addDays} from "../../shared/dates.js";
import {post} from "../data/api.js";
import {saved} from "../data/saved.js";
import {useSession} from "../data/session.jsx";
import {useForm} from "../data/useForm.js";
import {KINDS, OUTCOMES, shortDate} from "../logic/words.js";
import {Button} from "../ui/Button.jsx";
import {Choices, Field, Problem} from "../ui/Field.jsx";
import {useNotice} from "../ui/Notice.jsx";

const QUESTIONS = {call: "What happened on the call?", whatsapp: "What happened on WhatsApp?", note: "What did you talk about?"};
// A lead can join, a member can promise to pay; the other choice would only be in the way.
const hidden = lead => (lead ? "will_pay" : "will_join");

const DAYS = [["", "Not needed"], ["tomorrow", "Tomorrow"], ["three", "3 days"], ["week", "1 week"], ["date", "Date"]];

const nextDay = ({when, date}, today) => ({tomorrow: addDays(today, 1), three: addDays(today, 3), week: addDays(today, 7), date}[when] || undefined);

export function ContactForm({person, lead = false, via, onClose, draft}) {
  const {today} = useSession();
  const say = useNotice();
  const form = useForm({
    initial: {kind: via === "note" ? "call" : via, outcome: via === "whatsapp" ? "messaged" : "", note: "", when: "", date: ""},
    draft,
    check: values => ({
      outcome: values.outcome ? "" : "Pick what happened.",
      date: values.when === "date" && !(values.date >= today) ? "Pick today or a later date." : ""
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
      say(`${person.name}: saved. ${next ? `Next call ${shortDate(next)}.` : "No call planned."}`);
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
      {via === "note" && <Choices form={form} name="kind" label="How did you talk?" options={KINDS} />}
      <Choices form={form} name="outcome" label={QUESTIONS[via]} options={OUTCOMES.filter(([value]) => value !== hidden(lead))}
        onPick={pickOutcome} />
      <Choices form={form} name="when" label="Next call" options={DAYS} />
      {form.values.when === "date" && <Field form={form} name="date" label="Date of the next call" type="date" min={today} />}
      <Field form={form} name="note" label="Note" optional maxLength={500} placeholder="For example: call in the evening" />
      <Problem form={form} />
      <div className="buttons">
        <Button type="submit" look="primary" busy={form.busy} busyText="Saving">Save</Button>
        <Button onClick={onClose}>Not now</Button>
      </div>
    </form>
  );
}
