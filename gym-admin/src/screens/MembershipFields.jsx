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
    sums.before > 0 && ["Pehle ka baaki", rupees(sums.before)],
    sums.before < 0 && ["Pehle ka advance", `- ${rupees(-sums.before)}`],
    sums.paid > 0 && ["Abhi diye", `- ${rupees(sums.paid)}`]
  ].filter(Boolean);
  return (
    <dl className="bill">
      {lines.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
      <div className="bill-left"><dt>{sums.left < 0 ? "Advance rahega" : "Baaki rahega"}</dt><dd>{rupees(Math.abs(sums.left))}</dd></div>
    </dl>
  );
}

export function MembershipFields({form, plans, plan, sums, today, optional}) {
  const {owner} = useSession();
  const {values} = form;
  if (!plans.length) {
    return <p className="tip">Abhi koi plan chalu nahi hai. {owner ? <Link
      to="/more/plans">Plan banayein</Link> : "Owner se plan banwayein"}, phir membership jodein.</p>;
  }
  const options = plans.map(each => [String(each.id), <><b>{each.name}</b> {rupees(each.price)}</>]);
  if (optional) options.push(["", "Abhi plan nahi"]);
  return (
    <>
      <Choices form={form} name="planId" label="Plan" options={options} />
      {plan && (
        <>
          <div className="field-pair">
            <Field form={form} name="startsOn" label="Kab se" type="date" />
            <RupeeField form={form} name="discount" label="Discount" optional placeholder="0" />
          </div>
          {values.startsOn && (
            <p className="period" role="status">
              {showDate(values.startsOn)} se <strong>{showDate(membershipEnd(values.startsOn, plan.unit, plan.count))}</strong> tak
            </p>
          )}
          {sums.total > 0 && <Choices form={form} name="pay" label={`${rupees(sums.total)} mile?`} options={PAY_CHOICES} />}
          {values.pay === "part" && <RupeeField form={form} name="amount" label="Kitne rupaye mile" />}
          {(values.pay === "part" || values.pay === "full") && sums.total > 0 && <PaymentFields form={form} amount={sums.paid} today={today} />}
          <Bill sums={sums} />
        </>
      )}
    </>
  );
}
