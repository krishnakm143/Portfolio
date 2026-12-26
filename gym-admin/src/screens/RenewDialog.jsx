import {useEffect, useRef, useState} from "react";
import {membershipEnd, renewalStart, showDate} from "../../shared/dates.js";
import {rupees} from "../../shared/money.js";
import {newRequestId, post} from "../data/api.js";
import {saved} from "../data/saved.js";
import {useSession} from "../data/session.jsx";
import {useData} from "../data/store.js";
import {useForm} from "../data/useForm.js";
import {bill, checkMembership, membershipBody, startValues} from "../logic/membership.js";
import {Button} from "../ui/Button.jsx";
import {Dialog} from "../ui/Dialog.jsx";
import {Problem} from "../ui/Field.jsx";
import {useNotice} from "../ui/Notice.jsx";
import {LoadError, Loading} from "../ui/States.jsx";
import {MembershipFields} from "./MembershipFields.jsx";
import {ReceiptDialog} from "./Receipt.jsx";

function RenewForm({member, plans, onDirty, onDone}) {
  const {today} = useSession();
  const requestId = useRef(newRequestId());
  const last = plans.find(plan => plan.name === member.planName);
  const work = values => {
    const plan = plans.find(({id}) => String(id) === values.planId);
    return {plan, sums: bill(values, plan, member)};
  };
  const form = useForm({
    initial: {...startValues(today, renewalStart(member.endsOn, today)), planId: last ? String(last.id) : ""},
    check: values => {
      const {plan, sums} = work(values);
      return checkMembership(values, plan, sums, today);
    },
    send: values => {
      const {plan, sums} = work(values);
      return post(`/api/members/${member.id}/memberships`, membershipBody(values, plan, sums, requestId.current));
    },
    done: onDone
  });
  useEffect(() => onDirty(form.dirty), [form.dirty, onDirty]);
  const {plan, sums} = work(form.values);
  return (
    <form ref={form.formRef} onSubmit={form.submit} noValidate>
      <p className="lead-in">{member.endsOn ? `The last membership ${member.endsOn < today ? "ended" : "ends"} on ${showDate(member.endsOn)}.` : "First membership."}</p>
      <MembershipFields form={form} plans={plans} plan={plan} sums={sums} today={today} />
      <Problem form={form} savedMember={() => member.id} />
      <div className="buttons dialog-foot">
        <Button type="submit" look="primary" busy={form.busy} busyText="Saving">
          {plan && form.values.startsOn ? `Renew until ${showDate(membershipEnd(form.values.startsOn, plan.unit, plan.count))}` : "Renew"}
        </Button>
      </div>
    </form>
  );
}

export function RenewDialog({member, onClose}) {
  const say = useNotice();
  const plans = useData("/api/plans");
  // Rows from a list do not carry the advance, so the full record decides what is due.
  const full = useData(`/api/members/${member.id}`);
  const [dirty, setDirty] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const error = (!plans.data && plans.error) || (!full.data && full.error);

  function done(answer) {
    saved(answer);
    if (answer.payment) {
      setReceipt(answer);
      return;
    }
    onClose();
    const {name, endsOn, due} = answer.member;
    say(`${name}: renewed until ${showDate(endsOn)}.${due > 0 ? ` ${rupees(due)} due.` : ""}`);
  }

  if (receipt) return <ReceiptDialog title="Renewed" {...receipt} onClose={onClose} />;
  return (
    <Dialog title={`${member.name}'s membership`} onClose={onClose} dirty={dirty}>
      {error ? <LoadError error={error} retry={() => { plans.reload(); full.reload(); }} />
        : !plans.data || !full.data ? <Loading rows={3} />
          : <RenewForm member={full.data.member} plans={plans.data.plans.filter(plan => plan.active)} onDirty={setDirty} onDone={done} />}
    </Dialog>
  );
}
