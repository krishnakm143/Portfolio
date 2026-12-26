import {showDate} from "../../shared/dates.js";
import {rupees} from "../../shared/money.js";
import {ReasonDialog} from "./ReasonDialog.jsx";

export function CancelPayment({payment, name, onClose}) {
  const amount = rupees(payment.amount);
  return (
    <ReasonDialog title={`${amount} ka payment cancel karein?`} path={`/api/payments/${payment.id}/cancel`} action={`${amount} cancel karein`}
      done={`${name}: ${amount} ka payment cancel ho gaya.`} onClose={onClose}>
      <p className="lead-in">
        {name}, receipt {payment.receiptNo}, {showDate(payment.paidOn)}. Yeh rakam kul hisaab se hat jayegi aur phir se baaki mein judegi.
        Payment list mein kata hua dikhega.
      </p>
    </ReasonDialog>
  );
}
