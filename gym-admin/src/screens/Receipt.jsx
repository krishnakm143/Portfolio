import {showDate} from "../../shared/dates.js";
import {rupees} from "../../shared/money.js";
import {useSession} from "../data/session.jsx";
import {messageText} from "../logic/message.js";
import {METHOD_NAMES} from "../logic/words.js";
import {Button} from "../ui/Button.jsx";
import {Dialog} from "../ui/Dialog.jsx";
import {showPhone, WhatsAppLink} from "./Reach.jsx";

export function ReceiptDialog({title = "Receipt", member, payment, onClose}) {
  const {gym, today} = useSession();
  // An old receipt names the membership it paid for, not the one running now.
  const paidFor = member.memberships.find(({id}) => id === payment.membershipId) ?? member;
  const row = {...member, planName: paidFor.planName, endsOn: paidFor.endsOn};
  const lines = [
    ["Receipt number", payment.receiptNo],
    ["Date", showDate(payment.paidOn)],
    ["Name", member.name],
    ["Paid by", METHOD_NAMES[payment.method]],
    ["Plan", row.planName],
    ["Last day", row.endsOn && showDate(row.endsOn)],
    [member.advance > 0 ? "Advance now" : "Due now", rupees(member.advance > 0 ? member.advance : member.due)]
  ].filter(([, value]) => value);
  return (
    <Dialog title={title} onClose={onClose} className="receipt-dialog">
      <article className="receipt">
        <p className="receipt-gym">{gym.name}</p>
        {gym.phone && <p className="receipt-phone">{showPhone(gym.phone)}</p>}
        <p className="receipt-amount">{rupees(payment.amount)}</p>
        {payment.cancelledAt && <p className="receipt-cancelled">This payment has been cancelled.</p>}
        <dl>{lines.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
      </article>
      <div className="buttons dialog-foot">
        {!payment.cancelledAt && <WhatsAppLink person={member}
          text={messageText({row, gym, today, kind: "receipt", payment})}>Send on WhatsApp</WhatsAppLink>}
        <Button onClick={() => window.print()}>Print</Button>
        <Button look="primary" onClick={onClose}>Done</Button>
      </div>
    </Dialog>
  );
}
