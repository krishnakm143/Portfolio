import {rupees} from "../../shared/money.js";
import {upiUri} from "../../shared/upi.js";
import {useSession} from "../data/session.jsx";
import {METHODS} from "../logic/words.js";
import {Choices, Field} from "../ui/Field.jsx";
import {QrCode} from "../ui/QrCode.jsx";

function UpiCode({amount}) {
  const {gym, owner} = useSession();
  if (!gym?.upiId) {
    return owner
      ? <p className="tip">UPI ID abhi nahi hai. <a href="/more/gym" target="_blank" rel="noopener">UPI ID jodein</a>, phir yahan QR code dikhega.</p>
      : <p className="tip">UPI ID abhi nahi hai. Owner jod denge to yahan QR code dikhega.</p>;
  }
  if (!amount) return <p className="tip">Rakam likhte hi QR code yahan dikhega.</p>;
  return (
    <div className="upi">
      <QrCode text={upiUri({id: gym.upiId, name: gym.upiName || gym.name, amount, note: `${gym.name} fees`})}
        label={`${rupees(amount)} ka UPI QR code`} />
      <div>
        <p className="upi-amount">{rupees(amount)}</p>
        <p>Phone se scan karke dein. Paise aane ke baad hi save karein.</p>
        <p className="upi-id">{gym.upiId}</p>
      </div>
    </div>
  );
}

export function PaymentFields({form, amount, today}) {
  return (
    <>
      <Choices form={form} name="method" label="Kaise diye" options={METHODS} />
      {form.values.method === "upi" && <UpiCode amount={amount} />}
      <div className="field-pair">
        <Field form={form} name="paidOn" label="Payment ki tareekh" type="date" max={today} />
        <Field form={form} name="note" label="Note" optional maxLength={200} />
      </div>
    </>
  );
}
