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
      ? <p className="tip">There is no UPI ID yet. <a href="/more/gym" target="_blank" rel="noopener">Add your UPI ID</a> to see a QR code here.</p>
      : <p className="tip">There is no UPI ID yet. When the owner adds it, a QR code will show here.</p>;
  }
  if (!amount) return <p className="tip">Enter the amount to see the QR code here.</p>;
  return (
    <div className="upi">
      <QrCode text={upiUri({id: gym.upiId, name: gym.upiName || gym.name, amount, note: `${gym.name} fees`})}
        label={`UPI QR code for ${rupees(amount)}`} />
      <div>
        <p className="upi-amount">{rupees(amount)}</p>
        <p>Ask them to scan and pay. Save only after the money arrives.</p>
        <p className="upi-id">{gym.upiId}</p>
      </div>
    </div>
  );
}

export function PaymentFields({form, amount, today}) {
  return (
    <>
      <Choices form={form} name="method" label="Paid by" options={METHODS} />
      {form.values.method === "upi" && <UpiCode amount={amount} />}
      <div className="field-pair">
        <Field form={form} name="paidOn" label="Payment date" type="date" max={today} />
        <Field form={form} name="note" label="Note" optional maxLength={200} />
      </div>
    </>
  );
}
