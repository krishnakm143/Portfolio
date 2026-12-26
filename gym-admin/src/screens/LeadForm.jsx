import {addDays, showDate} from "../../shared/dates.js";
import {cleanPhone} from "../../shared/phone.js";
import {post} from "../data/api.js";
import {back, go, Link} from "../data/router.js";
import {saved} from "../data/saved.js";
import {useSession} from "../data/session.jsx";
import {useEditForm} from "../data/useEditForm.js";
import {useForm} from "../data/useForm.js";
import {nameError, phoneError} from "../logic/input.js";
import {Button} from "../ui/Button.jsx";
import {Conflict} from "../ui/Conflict.jsx";
import {Field, Problem} from "../ui/Field.jsx";
import {useNotice} from "../ui/Notice.jsx";
import {Page} from "../ui/Page.jsx";
import {showPhone} from "./Reach.jsx";

const LABELS = {name: "Naam", phone: "Phone", interest: "Kya chahiye", source: "Kahan se pata chala", nextFollowUpOn: "Agla call", notes: "Note"};
const SOURCES = ["Dost ne bataya", "Instagram", "Google", "Board dekha", "Khud aaye"];

const toValues = (lead = {}) => Object.fromEntries(
  Object.keys(LABELS).map(key => [key, (key === "phone" ? showPhone(lead.phone ?? "") : lead[key]) ?? ""])
);
const body = values => Object.fromEntries(
  Object.entries(values).map(([key, value]) => [key, key === "phone" ? cleanPhone(value) : value.trim() || null])
);
const check = values => ({name: nameError(values.name), phone: phoneError(values.phone)});

function Duplicate({form}) {
  if (form.problem?.code !== "duplicate_phone") return null;
  const {existing} = form.problem;
  return (
    <div className="ask" role="alert">
      <p>{form.problem.message}</p>
      <div className="buttons">
        <Link to={`/${existing.type === "lead" ? "enquiry" : "members"}/${existing.id}`} className="button">{existing.name} ko kholo</Link>
        <Button busy={form.busy} busyText="Save ho raha hai" onClick={() => form.submit(null, {allowDuplicate: true})}>Phir bhi jodo</Button>
      </div>
    </div>
  );
}

function LeadFields({form, today}) {
  return (
    <>
      <Field form={form} name="name" label="Naam" maxLength={80} autoCapitalize="words" />
      <Field form={form} name="phone" label="Mobile number" type="tel" inputMode="tel" maxLength={20} />
      <Duplicate form={form} />
      <Field form={form} name="interest" label="Kya chahiye" optional maxLength={100} placeholder="Jaise: weight loss, sirf subah" />
      <Field form={form} name="source" label="Kahan se pata chala" optional maxLength={60} list="lead-sources" />
      <Field form={form} name="nextFollowUpOn" label="Agla call kab" optional type="date" min={today}
        hint="Us din yeh naam Aaj ki list mein aayega." />
      <Field form={form} name="notes" label="Note" optional as="textarea" rows={3} maxLength={1000} />
      <datalist id="lead-sources">{SOURCES.map(source => <option key={source} value={source} />)}</datalist>
    </>
  );
}

export function NewLead() {
  const {today} = useSession();
  const say = useNotice();
  const form = useForm({
    initial: {...toValues(), nextFollowUpOn: addDays(today, 1)},
    draft: "lead-new",
    check,
    send: (values, extra) => post("/api/leads", {...body(values), ...extra}),
    done(answer) {
      saved(answer);
      go(`/enquiry/${answer.lead.id}`, {replace: true});
      say(`${answer.lead.name} ki enquiry likh li.`);
    }
  });
  return (
    <Page title="Nayi enquiry" backTo="/enquiry" className="page-form">
      <form className="wide-form" ref={form.formRef} onSubmit={form.submit} noValidate>
        {form.fromDraft && form.dirty && (
          <p className="tip">Pichhli baar ka likha hua wapas aa gaya. <button type="button" className="text-button"
            onClick={() => form.reset()}>Saaf karein</button></p>
        )}
        <LeadFields form={form} today={today} />
        <Problem form={form} />
        <div className="buttons form-foot"><Button type="submit" look="primary" busy={form.busy}
          busyText="Save ho raha hai">Enquiry jodein</Button></div>
      </form>
    </Page>
  );
}

export function LeadForm({lead}) {
  const {today} = useSession();
  const say = useNotice();
  const {form, conflict} = useEditForm({
    name: "lead",
    path: `/api/leads/${lead.id}`,
    record: lead,
    toValues,
    toBody: body,
    check,
    done(answer) {
      saved(answer);
      back(`/enquiry/${lead.id}`);
      say(`${answer.lead.name}: details save ho gayi.`);
    }
  });
  return (
    <Page title={`${lead.name}: details`} backTo={`/enquiry/${lead.id}`} className="page-form">
      <form className="wide-form" ref={form.formRef} onSubmit={form.submit} noValidate>
        <LeadFields form={form} today={today} />
        <Problem form={form} />
        {conflict && <Conflict {...conflict} labels={LABELS} show={(value, key) => (key === "nextFollowUpOn" ? showDate(value) : value)} />}
        {!conflict && (
          <div className="buttons form-foot">
            <Button onClick={() => { form.reset(); back(`/enquiry/${lead.id}`); }}>Rehne dein</Button>
            <Button type="submit" look="primary" busy={form.busy} busyText="Save ho raha hai">Details save karein</Button>
          </div>
        )}
      </form>
    </Page>
  );
}
