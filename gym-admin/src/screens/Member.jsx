import {useRef, useState} from "react";
import {showDate} from "../../shared/dates.js";
import {rupees} from "../../shared/money.js";
import {post, remove} from "../data/api.js";
import {go} from "../data/router.js";
import {saved} from "../data/saved.js";
import {useSession} from "../data/session.jsx";
import {useData} from "../data/store.js";
import {useAction} from "../data/useAction.js";
import {useContact} from "../data/useContact.js";
import {GENDERS, lastDay, METHOD_NAMES} from "../logic/words.js";
import {Button, ButtonLink} from "../ui/Button.jsx";
import {Mark} from "../ui/Mark.jsx";
import {useNotice} from "../ui/Notice.jsx";
import {Page} from "../ui/Page.jsx";
import {LoadError, Loading} from "../ui/States.jsx";
import {CameToday} from "./CameToday.jsx";
import {CancelPayment} from "./CancelPayment.jsx";
import {Confirm} from "./Confirm.jsx";
import {ContactForm} from "./ContactForm.jsx";
import {ContactHistory, History, NextCall} from "./History.jsx";
import {MemberForm} from "./MemberForm.jsx";
import {MessageDialog} from "./MessageDialog.jsx";
import {PaymentDialog} from "./PaymentDialog.jsx";
import {CallLink, showPhone} from "./Reach.jsx";
import {ReasonDialog} from "./ReasonDialog.jsx";
import {ReceiptDialog} from "./Receipt.jsx";
import {RenewDialog} from "./RenewDialog.jsx";
import {Visits} from "./Visits.jsx";

function Standing({member, today}) {
  const money = member.due > 0 ? {tone: "red", big: rupees(member.due), small: "due"}
    : member.advance > 0 ? {tone: "plain", big: rupees(member.advance), small: "advance"}
      : {tone: "plain", big: "₹0", small: "nothing due"};
  return (
    <div className="standing">
      <div className={`standing-part standing-${member.status}`}>
        <b>{member.endsOn ? showDate(member.endsOn) : "No plan"}</b>
        <span>{member.endsOn ? `last day. ${lastDay(member, today).split(",")[0]}` : "no membership yet"}</span>
      </div>
      <div className={`standing-part standing-${money.tone}`}><b>{money.big}</b><span>{money.small}</span></div>
    </div>
  );
}

function Facts({member}) {
  const facts = [
    ["Phone", showPhone(member.phone)],
    ["Plan", member.planName],
    ["Joined", member.joinedOn && showDate(member.joinedOn)],
    ["Birthday", member.birthDate && showDate(member.birthDate)],
    ["", GENDERS.find(([key]) => key && key === member.gender)?.[1], "Gender"],
    ["Address", member.address],
    ["Note", member.notes]
  ].filter(([, value]) => value);
  return <dl className="facts">{facts.map(([name, value, other]) => <div key={name || other}><dt>{name || other}</dt><dd>{value}</dd></div>)}</dl>;
}

function PaymentLine({payment, owner, onReceipt, onCancel}) {
  return (
    <li className="line-money" data-cancelled={payment.cancelledAt ? true : undefined}>
      <b className="line-figure">{rupees(payment.amount)}</b>
      <div className="line-main">
        <p>{METHOD_NAMES[payment.method]}, {showDate(payment.paidOn)}</p>
        <p className="quiet">Receipt {payment.receiptNo}{payment.note ? `. ${payment.note}` : ""}</p>
        {payment.cancelledAt && <p className="cancelled">Cancelled: {payment.cancelReason}</p>}
      </div>
      {!payment.cancelledAt && (
        <div className="line-actions">
          <Button look="quiet" aria-label={`Show receipt ${payment.receiptNo}`} onClick={onReceipt}>Receipt</Button>
          {owner && <Button look="quiet-danger" aria-label={`Cancel the payment of ${rupees(payment.amount)}`} onClick={onCancel}>Cancel</Button>}
        </div>
      )}
    </li>
  );
}

function MembershipLine({membership, owner, onCancel}) {
  return (
    <li className="line-money" data-cancelled={membership.cancelledAt ? true : undefined}>
      <b className="line-figure">{rupees(membership.price - membership.discount)}</b>
      <div className="line-main">
        <p>{membership.planName}</p>
        <p className="quiet">{showDate(membership.startsOn)} to {showDate(membership.endsOn)}
          {membership.discount > 0 && `. Discount ${rupees(membership.discount)}`}</p>
        {membership.cancelledAt && <p className="cancelled">Cancelled: {membership.cancelReason}</p>}
      </div>
      {!membership.cancelledAt && owner && (
        <div className="line-actions">
          <Button look="quiet-danger" aria-label={`Cancel the ${membership.planName} membership`} onClick={onCancel}>Cancel</Button>
        </div>
      )}
    </li>
  );
}

function Leaving({member, owner, setDialog}) {
  const say = useNotice();
  const failed = error => say(error.message);
  const restore = useAction(async () => {
    saved(await post(`/api/members/${member.id}/restore`));
    say(`${member.name} is back in the list.`);
  }, failed);
  const archive = useAction(async () => {
    saved(await post(`/api/members/${member.id}/archive`));
    say(`${member.name} moved to the archive.`, {text: "Bring back", run: restore.run});
  }, failed);
  return (
    <section className="history leaving">
      <h2>{member.status === "archived" ? "In the archive" : "Left the gym?"}</h2>
      <p className="none">
        {member.status === "archived" ? "Hidden from the Today list and active members. All records are kept."
          : "Archiving hides them from your daily lists. Records are kept and you can bring them back."}
      </p>
      <div className="buttons">
        {member.status === "archived"
          ? <Button busy={restore.busy} busyText="Bringing back" onClick={restore.run}>Bring back to the list</Button>
          : <Button busy={archive.busy} busyText="Archiving" onClick={archive.run}>Archive</Button>}
        {owner && <Button look="quiet-danger" onClick={() => setDialog({kind: "delete"})}>Delete {member.name}</Button>}
      </div>
    </section>
  );
}

function MemberPage({member}) {
  const {today, owner} = useSession();
  const say = useNotice();
  const [dialog, setDialog] = useState(null);
  const place = useRef(null);
  const contact = useContact(`member-${member.id}`, place);
  const close = () => setDialog(null);
  const archived = member.status === "archived";

  return (
    <Page title={member.name} backTo="/members" backText="Back to members" className="page-record"
      action={<ButtonLink to={`/members/${member.id}/edit`} aria-label={`Edit ${member.name}'s details`}>Edit</ButtonLink>}>
      <p className="under-title"><Mark status={member.status} /></p>
      <Standing member={member} today={today} />
      <div ref={place}>
        <div className="record-actions">
          <CallLink person={member} onUse={() => contact.open("call")} />
          <Button look="outline" onClick={() => setDialog({kind: "message"})}>WhatsApp</Button>
          <Button onClick={() => setDialog({kind: "payment"})}>Payment</Button>
          {!archived && <Button onClick={() => setDialog({kind: "renew"})}>{member.endsOn ? "Renew" : "Add plan"}</Button>}
          {!archived && <CameToday row={member} />}
          <Button aria-expanded={contact.via === "note"} onClick={() => (contact.via === "note" ? contact.close() : contact.open("note"))}>Note</Button>
        </div>
        {contact.via && <ContactForm key={contact.via} person={member} {...contact.form} />}
      </div>
      <NextCall day={member.nextFollowUpOn} today={today} />
      <Facts member={member} />
      <History title="Payments" items={member.payments} empty="No payments yet." render={payment => (
        <PaymentLine key={payment.id} payment={payment} owner={owner} onReceipt={() => setDialog({kind: "receipt", payment})}
          onCancel={() => setDialog({kind: "cancel-payment", payment})} />
      )} />
      <History title="Membership" items={member.memberships} empty="No memberships yet." render={membership => (
        <MembershipLine key={membership.id} membership={membership} owner={owner}
          onCancel={() => setDialog({kind: "cancel-membership", membership})} />
      )} />
      <ContactHistory contacts={member.contacts} />
      <Visits visits={member.visits} today={today} />
      <Leaving member={member} owner={owner} setDialog={setDialog} />

      {dialog?.kind === "message" && <MessageDialog person={member} onClose={close} onUse={() => { close(); contact.open("whatsapp"); }} />}
      {dialog?.kind === "payment" && <PaymentDialog member={member} onClose={close} />}
      {dialog?.kind === "renew" && <RenewDialog member={member} onClose={close} />}
      {dialog?.kind === "receipt" && <ReceiptDialog member={member} payment={dialog.payment} onClose={close} />}
      {dialog?.kind === "cancel-payment" && <CancelPayment payment={dialog.payment} name={member.name} onClose={close} />}
      {dialog?.kind === "cancel-membership" && (
        <ReasonDialog title={`Cancel the ${dialog.membership.planName} membership?`} path={`/api/memberships/${dialog.membership.id}/cancel`}
          action="Cancel membership"
          done={`${member.name}: ${dialog.membership.planName} membership cancelled.`} onClose={close}>
          <p className="lead-in">{member.name}, {showDate(dialog.membership.startsOn)} to {showDate(dialog.membership.endsOn)}. Its fee will no longer be due.
            Money already paid stays as advance.</p>
        </ReasonDialog>
      )}
      {dialog?.kind === "delete" && (
        <Confirm title={`Delete ${member.name} forever?`} action="Delete forever" busyText="Deleting"
          onClose={close} work={async () => {
          await remove(`/api/members/${member.id}`);
          close();
          go("/members", {replace: true});
          saved();
          say(`${member.name} deleted.`);
        }}>
          <p><strong>Deleted:</strong> name, phone, address, note, attendance and call history.</p>
          <p><strong>Kept:</strong> {member.payments.length} {member.payments.length === 1 ? "payment" : "payments"} under the name "Deleted member", so your totals stay right.</p>
          <p>You cannot undo this. To only hide them from the list, archive them.</p>
        </Confirm>
      )}
    </Page>
  );
}

export function Member({id, editing}) {
  const {data, error, reload} = useData(`/api/members/${id}`);
  if (data) return editing ? <MemberForm member={data.member} /> : <MemberPage member={data.member} />;
  return (
    <Page title="Member" backTo="/members" backText="Back to members">
      {!error ? <Loading rows={5} /> : error.code === "not_found"
        ? <div className="state"><p className="state-title">This member was not found.</p><p>They may have been deleted.</p><div
          className="buttons"><ButtonLink to="/members">See members</ButtonLink></div></div>
        : <LoadError error={error} retry={reload} />}
    </Page>
  );
}
