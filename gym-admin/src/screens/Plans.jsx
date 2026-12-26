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
      name: values.name.trim() ? "" : "Plan ka naam likhein, jaise: 3 mahine.",
      count: readRupees(values.count) > 0 ? "" : "Kitne mahine ya din, 1 ya zyada likhein.",
      price: amountError(values.price, {zero: true})
    }),
    send: values => {
      const body = {name: values.name.trim(), unit: values.unit, count: readRupees(values.count), price: readRupees(values.price)};
      return plan ? patch(`/api/plans/${plan.id}`, body) : post("/api/plans", body);
    },
    done(answer) {
      onClose();
      saved();
      say(`${answer.plan.name}: plan save ho gaya.`);
    }
  });
  return (
    <Dialog title={plan ? `${plan.name} plan badlein` : "Naya plan"} onClose={onClose} dirty={form.dirty}>
      <form ref={form.formRef} onSubmit={form.submit} noValidate>
        {plan && <p className="lead-in">Naya daam sirf aage ki membership par lagega. Purani jaisi hai waisi rahegi.</p>}
        <Field form={form} name="name" label="Plan ka naam" maxLength={60} placeholder="Jaise: 3 mahine" />
        <div className="field-pair">
          <Field form={form} name="count" label="Kitna lamba" inputMode="numeric" maxLength={3} />
          <Choices form={form} name="unit" label="Mahine ya din" options={[["month", "Mahine"], ["day", "Din"]]} />
        </div>
        <RupeeField form={form} name="price" label="Fees (rupaye)" />
        <Problem form={form} />
        <div className="buttons dialog-foot"><Button type="submit" look="primary" busy={form.busy}
          busyText="Save ho raha hai">Plan save karein</Button></div>
      </form>
    </Dialog>
  );
}

function PlanLine({plan, owner, onEdit}) {
  const say = useNotice();
  const note = [planLength(plan) !== plan.name && planLength(plan), !plan.active && "band hai, naye member ko nahi dikhta"].filter(Boolean).join(", ");
  const turn = useAction(async () => {
    await patch(`/api/plans/${plan.id}`, {active: !plan.active});
    saved();
    say(plan.active ? `${plan.name}: plan band. Chalu membership par koi asar nahi.` : `${plan.name}: plan phir chalu.`);
  }, error => say(error.message));
  return (
    <li className="line-money" data-off={!plan.active || undefined}>
      <b className="line-figure">{rupees(plan.price)}</b>
      <div className="line-main"><p><strong>{plan.name}</strong></p>{note && <p className="quiet">{note}</p>}</div>
      {owner && (
        <div className="line-actions">
          <Button look="quiet" aria-label={`${plan.name} plan badlein`} onClick={onEdit}>Badlein</Button>
          <Button look="quiet" aria-label={`${plan.name} plan ${plan.active ? "band" : "chalu"} karein`} busy={turn.busy} busyText="Ruk jaiye"
            onClick={turn.run}>{plan.active ? "Band karein" : "Chalu karein"}</Button>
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
    <Page title="Plans" backTo="/more" action={owner && <Button look="primary" onClick={() => setDialog({})}>Plan jodein</Button>}>
      {error && !data && <LoadError error={error} retry={reload} />}
      {!data && !error && <Loading rows={4} />}
      {data && !data.plans.length && (
        <Empty title="Abhi koi plan nahi.">
          <p>{owner ? "Jaise: 1 mahina, ₹1,000. Member jodte waqt yahi plan dikhenge." : "Owner plan banayenge to yahan dikhenge."}</p>
        </Empty>
      )}
      {data?.plans.length > 0 && <div className="register"><ul className="lines">{data.plans.map(plan => <PlanLine key={plan.id} plan={plan}
        owner={owner} onEdit={() => setDialog({plan})} />)}</ul></div>}
      {dialog && <PlanDialog plan={dialog.plan} onClose={() => setDialog(null)} />}
    </Page>
  );
}
