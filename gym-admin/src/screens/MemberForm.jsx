import {useRef} from "react";
import {showDate} from "../../shared/dates.js";
import {cleanPhone, waLink} from "../../shared/phone.js";
import {newRequestId, post} from "../data/api.js";
import {back, go, Link, useRoute} from "../data/router.js";
import {saved} from "../data/saved.js";
import {useSession} from "../data/session.jsx";
import {useData} from "../data/store.js";
import {useEditForm} from "../data/useEditForm.js";
import {useForm} from "../data/useForm.js";
import {nameError, phoneError} from "../logic/input.js";
import {bill, checkMembership, membershipBody, startValues} from "../logic/membership.js";
import {messageText} from "../logic/message.js";
import {GENDERS} from "../logic/words.js";
import {Button} from "../ui/Button.jsx";
import {Conflict} from "../ui/Conflict.jsx";
import {Choices, Field, Problem} from "../ui/Field.jsx";
import {useNotice} from "../ui/Notice.jsx";
import {Page} from "../ui/Page.jsx";
import {LoadError, Loading} from "../ui/States.jsx";
import {MembershipFields} from "./MembershipFields.jsx";
import {showPhone} from "./Reach.jsx";

const LABELS = {name: "Naam", phone: "Phone", gender: "Gender", birthDate: "Birthday", address: "Pata", notes: "Note", joinedOn: "Join kiya"};

const toValues = (member = {}) => Object.fromEntries(
  Object.keys(LABELS).map(key => [key, (key === "phone" ? showPhone(member.phone ?? "") : member[key]) ?? ""])
);

const showValue = (value, key) => (
  key === "gender" ? GENDERS.find(([each]) => each === value)?.[1] : ["birthDate", "joinedOn"].includes(key) ? showDate(value) : value
);

const checkPerson = values => ({name: nameError(values.name), phone: phoneError(values.phone)});

// Empty boxes go as null, so a cleared birthday is really cleared.
const personBody = values => Object.fromEntries(
  Object.entries(values).filter(([key]) => key in LABELS).map(([key, value]) => [key, key === "phone" ? cleanPhone(value) : value.trim() || null])
);

function Duplicate({form, action}) {
  const {problem} = form;
  if (problem?.code !== "duplicate_phone") return null;
  return (
    <div className="ask" role="alert">
      <p>Yeh number pehle se <strong>{problem.existing.name}</strong> ka hai.</p>
      <div className="buttons">
        <Link to={`/members/${problem.existing.id}`} className="button">Usi member ko kholo</Link>
        <Button busy={form.busy} busyText="Save ho raha hai" onClick={() => form.submit(null, {allowDuplicate: true})}>{action}</Button>
      </div>
    </div>
  );
}

const INSIDE = ["gender", "birthDate", "joinedOn", "address", "notes"];

function MoreDetails({form, today, open}) {
  return (
    <details className="more-details" open={open || INSIDE.some(name => form.errors[name])}>
      <summary>Baaki details <span className="optional">(chahein to)</span></summary>
      <div>
        <Choices form={form} name="gender" label="Gender" options={GENDERS} />
        <div className="field-pair">
          <Field form={form} name="birthDate" label="Birthday" type="date" max={today} />
          <Field form={form} name="joinedOn" label="Join kiya" type="date" />
        </div>
        <Field form={form} name="address" label="Pata" as="textarea" rows={2} maxLength={300} />
        <Field form={form} name="notes" label="Note" as="textarea" rows={3} maxLength={1000} hint="Jaise: ghutne mein dard, subah aate hain." />
      </div>
    </details>
  );
}

function AddMember({plans, lead}) {
  const {today, gym} = useSession();
  const say = useNotice();
  const requestId = useRef(newRequestId());
  const work = values => {
    const plan = plans.find(({id}) => String(id) === values.planId);
    return {plan, sums: bill(values, plan)};
  };
  const form = useForm({
    initial: {...toValues({joinedOn: today, name: lead?.name, phone: lead?.phone, notes: lead?.notes}), ...startValues(today)},
    draft: lead ? `member-lead-${lead.id}` : "member-new",
    check: values => {
      const {plan, sums} = work(values);
      return {...checkPerson(values), ...(plan ? checkMembership(values, plan, sums, today) : {})};
    },
    send: (values, extra) => {
      const {plan, sums} = work(values);
      const body = {...personBody(values), ...extra, leadId: lead?.id};
      if (plan) body.membership = membershipBody(values, plan, sums, requestId.current);
      return post("/api/members", body);
    },
    done(answer) {
      const {member} = answer;
      saved(answer);
      go(`/members/${member.id}`, {replace: true});
      say(`${member.name} jud gaye.`, {text: "Welcome WhatsApp", href: waLink(member.phone, messageText({row: member, gym, today, kind: "welcome"}))});
    }
  });
  const {plan, sums} = work(form.values);

  return (
    <form className="wide-form" ref={form.formRef} onSubmit={form.submit} noValidate>
      {form.fromDraft && form.dirty && (
        <p className="tip">Pichhli baar ka likha hua wapas aa gaya. <button type="button" className="text-button"
          onClick={() => form.reset()}>Saaf karein</button></p>
      )}
      <Field form={form} name="name" label="Naam" maxLength={80} autoCapitalize="words" />
      <Field form={form} name="phone" label="Mobile number" type="tel" inputMode="tel" maxLength={20} />
      <Duplicate form={form} action="Phir bhi jodo" />
      <MembershipFields form={form} plans={plans} plan={plan} sums={sums} today={today} optional />
      <MoreDetails form={form} today={today} />
      <Problem form={form} savedMember={current => current.memberId ?? current.id} />
      <div className="buttons form-foot">
        <Button type="submit" look="primary" busy={form.busy} busyText="Jod rahe hain">Member jodein</Button>
      </div>
    </form>
  );
}

export function NewMember() {
  const {query} = useRoute();
  const leadId = query.get("lead");
  const plans = useData("/api/plans");
  const lead = useData(leadId ? `/api/leads/${leadId}` : null);
  const error = (!plans.data && plans.error) || (leadId && !lead.data && lead.error);
  const ready = plans.data && (!leadId || lead.data);
  return (
    <Page title="Naya member" backTo={leadId ? `/enquiry/${leadId}` : "/members"} className="page-form">
      {error ? <LoadError error={error} retry={() => { plans.reload(); lead.reload(); }} />
        : !ready ? <Loading rows={3} />
          : <AddMember plans={plans.data.plans.filter(plan => plan.active)} lead={lead.data?.lead} />}
    </Page>
  );
}

export function MemberForm({member}) {
  const {today} = useSession();
  const say = useNotice();
  const {form, conflict} = useEditForm({
    name: "member",
    path: `/api/members/${member.id}`,
    record: member,
    toValues,
    toBody: personBody,
    check: checkPerson,
    done(answer) {
      saved(answer);
      back(`/members/${member.id}`);
      say(`${answer.member.name}: details save ho gayi.`);
    }
  });
  return (
    <Page title={`${member.name}: details`} backTo={`/members/${member.id}`} className="page-form">
      <form className="wide-form" ref={form.formRef} onSubmit={form.submit} noValidate>
        <Field form={form} name="name" label="Naam" maxLength={80} autoCapitalize="words" />
        <Field form={form} name="phone" label="Mobile number" type="tel" inputMode="tel" maxLength={20} />
        <Duplicate form={form} action="Phir bhi save karo" />
        <MoreDetails form={form} today={today} open />
        <Problem form={form} />
        {conflict && <Conflict {...conflict} labels={LABELS} show={showValue} />}
        {!conflict && (
          <div className="buttons form-foot">
            <Button onClick={() => { form.reset(); back(`/members/${member.id}`); }}>Rehne dein</Button>
            <Button type="submit" look="primary" busy={form.busy} busyText="Save ho raha hai">Details save karein</Button>
          </div>
        )}
      </form>
    </Page>
  );
}
