import {membershipEnd, showDate} from "../../shared/dates.js";
import {rupees} from "../../shared/money.js";
import {useSession} from "../data/session.jsx";
import {Link} from "../data/router.js";
import {PAY_CHOICES} from "../logic/membership.js";
import {Choices, Field, RupeeField} from "../ui/Field.jsx";
import {PaymentFields} from "./PaymentFields.jsx";

function Bill({sums}) {
  const lines = [
    ["Plan", rupees(sums.price)],
    sums.discount > 0 && ["Discount", `- ${rupees(sums.discount)}`],
    sums.before > 0 && ["Due from before", rupees(sums.before)],
    sums.before < 0 && ["Advance from before", `- ${rupees(-sums.before)}`],
    sums.paid > 0 && ["Paid now", `- ${rupees(sums.paid)}`]
  ].filter(Boolean);
  return (
    <dl className="bill">
      {lines.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
      <div className="bill-left"><dt>{sums.left < 0 ? "Advance left" : "Still due"}</dt><dd>{rupees(Math.abs(sums.left))}</dd></div>
    </dl>
  );
}

export function MembershipFields({form, plans, plan, sums, today, optional}) {
  const {owner} = useSession();
  const {values} = form;
  if (!plans.length) {
    return <p className="tip">There is no active plan yet. {owner ? <Link
      to="/more/plans">Create a plan</Link> : "Ask the owner to create one"}, then add the membership.</p>;
  }
  const options = plans.map(each => [String(each.id), <><b>{each.name}</b> {rupees(each.price)}</>]);
  if (optional) options.push(["", "No plan yet"]);
  return (
    <>
      <Choices form={form} name="planId" label="Plan" options={options} />
      {plan && (
        <>
          <div className="field-pair">
            <Field form={form} name="startsOn" label="Starts on" type="date" />
            <RupeeField form={form} name="discount" label="Discount" optional placeholder="0" />
          </div>
          {values.startsOn && (
            <p className="period" role="status">
              {showDate(values.startsOn)} to <strong>{showDate(membershipEnd(values.startsOn, plan.unit, plan.count))}</strong>
            </p>
          )}
          {sums.total > 0 && <Choices form={form} name="pay" label={`${rupees(sums.total)} received?`} options={PAY_CHOICES} />}
          {values.pay === "part" && <RupeeField form={form} name="amount" label="Amount received" />}
          {(values.pay === "part" || values.pay === "full") && sums.total > 0 && <PaymentFields form={form} amount={sums.paid} today={today} />}
          <Bill sums={sums} />
        </>
      )}
    </>
  );
}
