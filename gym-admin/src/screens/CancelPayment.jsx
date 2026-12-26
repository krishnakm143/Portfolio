import {showDate} from "../../shared/dates.js";
import {rupees} from "../../shared/money.js";
import {ReasonDialog} from "./ReasonDialog.jsx";

export function CancelPayment({payment, name, onClose}) {
  const amount = rupees(payment.amount);
  return (
    <ReasonDialog title={`Cancel the payment of ${amount}?`} path={`/api/payments/${payment.id}/cancel`} action={`Cancel ${amount}`}
      done={`${name}: payment of ${amount} cancelled.`} onClose={onClose}>
      <p className="lead-in">
        {name}, receipt {payment.receiptNo}, {showDate(payment.paidOn)}. This amount will leave your totals and become due again.
        It stays in the payment list, crossed out.
      </p>
    </ReasonDialog>
  );
}
