import {useState} from "react";
import {rupees} from "../../shared/money.js";
import {patch, post} from "../data/api.js";
import {saved} from "../data/saved.js";
import {useSession} from "../data/session.jsx";
import {useData} from "../data/store.js";
import {useAction} from "../data/useAction.js";
import {useForm} from "../data/useForm.js";
import {amountError, readRupees} from "../logic/input.js";
import {planLength} from "../logic/words.js";
import {Button} from "../ui/Button.jsx";
import {Dialog} from "../ui/Dialog.jsx";
import {Choices, Field, Problem, RupeeField} from "../ui/Field.jsx";
import {useNotice} from "../ui/Notice.jsx";
import {Page} from "../ui/Page.jsx";
import {Empty, LoadError, Loading} from "../ui/States.jsx";

function PlanDialog({plan, onClose}) {
  const say = useNotice();
  const form = useForm({
    initial: {name: plan?.name ?? "", count: plan ? String(plan.count) : "1", unit: plan?.unit ?? "month", price: plan ? String(plan.price) : ""},
    check: values => ({
      name: values.name.trim() ? "" : "Enter the plan's name, for example: 3 months.",
      count: readRupees(values.count) > 0 ? "" : "Enter how many months or days, 1 or more.",
      price: amountError(values.price, {zero: true})
    }),
    send: values => {
      const body = {name: values.name.trim(), unit: values.unit, count: readRupees(values.count), price: readRupees(values.price)};
      return plan ? patch(`/api/plans/${plan.id}`, body) : post("/api/plans", body);
    },
    done(answer) {
      onClose();
      saved();
      say(`${answer.plan.name}: plan saved.`);
    }
  });
  return (
    <Dialog title={plan ? `Edit ${plan.name} plan` : "New plan"} onClose={onClose} dirty={form.dirty}>
      <form ref={form.formRef} onSubmit={form.submit} noValidate>
        {plan && <p className="lead-in">The new price applies only to future memberships. Old ones stay the same.</p>}
        <Field form={form} name="name" label="Plan name" maxLength={60} placeholder="For example: 3 months" />
        <div className="field-pair">
          <Field form={form} name="count" label="How long" inputMode="numeric" maxLength={3} />
          <Choices form={form} name="unit" label="Months or days" options={[["month", "Months"], ["day", "Days"]]} />
        </div>
        <RupeeField form={form} name="price" label="Fee (rupees)" />
        <Problem form={form} />
        <div className="buttons dialog-foot"><Button type="submit" look="primary" busy={form.busy}
          busyText="Saving">Save plan</Button></div>
      </form>
    </Dialog>
  );
}

function PlanLine({plan, owner, onEdit}) {
  const say = useNotice();
  const note = [planLength(plan) !== plan.name && planLength(plan), !plan.active && "switched off, hidden from new members"].filter(Boolean).join(", ");
  const turn = useAction(async () => {
    await patch(`/api/plans/${plan.id}`, {active: !plan.active});
    saved();
    say(plan.active ? `${plan.name}: plan switched off. Current memberships are not affected.` : `${plan.name}: plan switched on again.`);
  }, error => say(error.message));
  return (
    <li className="line-money" data-off={!plan.active || undefined}>
      <b className="line-figure">{rupees(plan.price)}</b>
      <div className="line-main"><p><strong>{plan.name}</strong></p>{note && <p className="quiet">{note}</p>}</div>
      {owner && (
        <div className="line-actions">
          <Button look="quiet" aria-label={`Edit ${plan.name} plan`} onClick={onEdit}>Edit</Button>
          <Button look="quiet" aria-label={`Switch ${plan.name} plan ${plan.active ? "off" : "on"}`} busy={turn.busy} busyText="Please wait"
            onClick={turn.run}>{plan.active ? "Switch off" : "Switch on"}</Button>
        </div>
      )}
    </li>
  );
}

export function Plans() {
  const {owner} = useSession();
  const {data, error, reload} = useData("/api/plans");
  const [dialog, setDialog] = useState(null);
  return (
    <Page title="Plans" backTo="/more" action={owner && <Button look="primary" onClick={() => setDialog({})}>Add plan</Button>}>
      {error && !data && <LoadError error={error} retry={reload} />}
      {!data && !error && <Loading rows={4} />}
      {data && !data.plans.length && (
        <Empty title="No plans yet.">
          <p>{owner ? "For example: 1 month, ₹1,000. You pick from these when you add a member." : "Plans will show here when the owner creates them."}</p>
        </Empty>
      )}
      {data?.plans.length > 0 && <div className="register"><ul className="lines">{data.plans.map(plan => <PlanLine key={plan.id} plan={plan}
        owner={owner} onEdit={() => setDialog({plan})} />)}</ul></div>}
      {dialog && <PlanDialog plan={dialog.plan} onClose={() => setDialog(null)} />}
    </Page>
  );
}
