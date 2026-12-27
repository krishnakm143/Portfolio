import {useRef, useState} from "react";
import {rupees} from "../../shared/money.js";
import {newRequestId, post} from "../data/api.js";
import {saved} from "../data/saved.js";
import {useSession} from "../data/session.jsx";
import {useForm} from "../data/useForm.js";
import {amountError, readRupees} from "../logic/input.js";
import {paidOnError} from "../logic/membership.js";
import {Button} from "../ui/Button.jsx";
import {Dialog} from "../ui/Dialog.jsx";
import {Problem, RupeeField} from "../ui/Field.jsx";
import {PaymentFields} from "./PaymentFields.jsx";
import {ReceiptDialog} from "./Receipt.jsx";

export function PaymentDialog({member, onClose}) {
  const {today} = useSession();
  const requestId = useRef(newRequestId());
  const [receipt, setReceipt] = useState(null);
  const form = useForm({
    initial: {amount: member.due > 0 ? String(member.due) : "", method: "cash", paidOn: today, note: ""},
    check: values => ({amount: amountError(values.amount), paidOn: paidOnError(values.paidOn, today)}),
    send: values => post(`/api/members/${member.id}/payments`, {
      amount: readRupees(values.amount), method: values.method, paidOn: values.paidOn, note: values.note.trim() || undefined, requestId: requestId.current
    }),
    done(answer) {
      setReceipt(answer);
      saved(answer);
    }
  });
  function saveAsNew() {
    requestId.current = newRequestId();
    form.submit();
  }
  if (receipt) return <ReceiptDialog title="Payment saved" {...receipt} onClose={onClose} />;
  const amount = readRupees(form.values.amount);
  const left = member.due - (amount ?? 0);

  return (
    <Dialog title={`Payment from ${member.name}`} onClose={onClose} dirty={form.dirty}>
      <form ref={form.formRef} onSubmit={form.submit} noValidate>
        <RupeeField form={form} name="amount" label="Amount received" className="field-big"
          hint={member.due > 0 ? `${rupees(member.due)} is due now.` : "Nothing is due. This will be kept as advance."} />
        {amount > 0 && member.due > 0 && left !== 0 && (
          <p className="tip">{left > 0 ? `${rupees(left)} will still be due after this.` : `${rupees(-left)} will be kept as advance.`}</p>
        )}
        <PaymentFields form={form} amount={amount} today={today} />
        <Problem form={form} savedMember={() => member.id}>
          <Button busy={form.busy} busyText="Saving" onClick={saveAsNew}>This is a separate payment, add it</Button>
        </Problem>
        <div className="buttons dialog-foot">
          <Button type="submit" look="primary" busy={form.busy}
            busyText="Saving">{amount > 0 ? `Save ${rupees(amount)}` : "Save payment"}</Button>
        </div>
      </form>
    </Dialog>
  );
}
