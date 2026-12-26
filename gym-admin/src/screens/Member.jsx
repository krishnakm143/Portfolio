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
  const money = member.due > 0 ? {tone: "red", big: rupees(member.due), small: "baaki"}
    : member.advance > 0 ? {tone: "plain", big: rupees(member.advance), small: "advance"}
      : {tone: "plain", big: "₹0", small: "kuch baaki nahi"};
  return (
    <div className="standing">
      <div className={`standing-part standing-${member.status}`}>
        <b>{member.endsOn ? showDate(member.endsOn) : "Plan nahi"}</b>
        <span>{member.endsOn ? `aakhri din. ${lastDay(member, today).split(",")[0]}` : "membership abhi nahi li"}</span>
      </div>
      <div className={`standing-part standing-${money.tone}`}><b>{money.big}</b><span>{money.small}</span></div>
    </div>
  );
}

function Facts({member}) {
  const facts = [
    ["Phone", showPhone(member.phone)],
    ["Plan", member.planName],
    ["Join kiya", member.joinedOn && showDate(member.joinedOn)],
    ["Birthday", member.birthDate && showDate(member.birthDate)],
    ["", GENDERS.find(([key]) => key && key === member.gender)?.[1], "Gender"],
    ["Pata", member.address],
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
        {payment.cancelledAt && <p className="cancelled">Cancel kiya: {payment.cancelReason}</p>}
      </div>
      {!payment.cancelledAt && (
        <div className="line-actions">
          <Button look="quiet" aria-label={`Receipt ${payment.receiptNo} dikhayein`} onClick={onReceipt}>Receipt</Button>
          {owner && <Button look="quiet-danger" aria-label={`${rupees(payment.amount)} ka payment cancel karein`} onClick={onCancel}>Cancel</Button>}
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
        <p className="quiet">{showDate(membership.startsOn)} se {showDate(membership.endsOn)}
          {membership.discount > 0 && `. Discount ${rupees(membership.discount)}`}</p>
        {membership.cancelledAt && <p className="cancelled">Cancel ki: {membership.cancelReason}</p>}
      </div>
      {!membership.cancelledAt && owner && (
        <div className="line-actions">
          <Button look="quiet-danger" aria-label={`${membership.planName} membership cancel karein`} onClick={onCancel}>Cancel</Button>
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
    say(`${member.name} wapas list mein hain.`);
  }, failed);
  const archive = useAction(async () => {
    saved(await post(`/api/members/${member.id}/archive`));
    say(`${member.name} archive mein gaye.`, {text: "Wapas layein", run: restore.run});
  }, failed);
  return (
    <section className="history leaving">
      <h2>{member.status === "archived" ? "Archive mein hai" : "Gym chhod diya?"}</h2>
      <p className="none">
        {member.status === "archived" ? "Aaj ki list aur active member mein nahi dikhte. Saara hisaab bacha hua hai."
          : "Archive karne se yeh roz ki list se hat jayenge. Hisaab bacha rahega aur wapas la sakte hain."}
      </p>
      <div className="buttons">
        {member.status === "archived"
          ? <Button busy={restore.busy} busyText="Wapas aa rahe hain" onClick={restore.run}>Wapas list mein layein</Button>
          : <Button busy={archive.busy} busyText="Archive ho raha hai" onClick={archive.run}>Archive karein</Button>}
        {owner && <Button look="quiet-danger" onClick={() => setDialog({kind: "delete"})}>{member.name} ko delete karein</Button>}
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
    <Page title={member.name} backTo="/members" backText="Members par wapas" className="page-record"
      action={<ButtonLink to={`/members/${member.id}/edit`} aria-label={`${member.name} ki details badlein`}>Badlein</ButtonLink>}>
      <p className="under-title"><Mark status={member.status} /></p>
      <Standing member={member} today={today} />
      <div ref={place}>
        <div className="record-actions">
          <CallLink person={member} onUse={() => contact.open("call")} />
          <Button look="outline" onClick={() => setDialog({kind: "message"})}>WhatsApp</Button>
          <Button onClick={() => setDialog({kind: "payment"})}>Payment</Button>
          {!archived && <Button onClick={() => setDialog({kind: "renew"})}>{member.endsOn ? "Renew" : "Plan dein"}</Button>}
          {!archived && <CameToday row={member} />}
          <Button aria-expanded={contact.via === "note"} onClick={() => (contact.via === "note" ? contact.close() : contact.open("note"))}>Note</Button>
        </div>
        {contact.via && <ContactForm key={contact.via} person={member} {...contact.form} />}
      </div>
      <NextCall day={member.nextFollowUpOn} today={today} />
      <Facts member={member} />
      <History title="Payments" items={member.payments} empty="Abhi koi payment nahi." render={payment => (
        <PaymentLine key={payment.id} payment={payment} owner={owner} onReceipt={() => setDialog({kind: "receipt", payment})}
          onCancel={() => setDialog({kind: "cancel-payment", payment})} />
      )} />
      <History title="Membership" items={member.memberships} empty="Abhi koi membership nahi." render={membership => (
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
        <ReasonDialog title={`${dialog.membership.planName} membership cancel karein?`} path={`/api/memberships/${dialog.membership.id}/cancel`}
          action="Membership cancel karein"
          done={`${member.name}: ${dialog.membership.planName} membership cancel ho gayi.`} onClose={close}>
          <p className="lead-in">{member.name}, {showDate(dialog.membership.startsOn)} se {showDate(dialog.membership.endsOn)}. Iski fees baaki se hat jayegi.
            Jo paise mil chuke hain woh advance mein rahenge.</p>
        </ReasonDialog>
      )}
      {dialog?.kind === "delete" && (
        <Confirm title={`${member.name} ko hamesha ke liye delete karein?`} action="Hamesha ke liye delete karein" busyText="Delete ho raha hai"
          onClose={close} work={async () => {
          await remove(`/api/members/${member.id}`);
          close();
          go("/members", {replace: true});
          saved();
          say(`${member.name} delete ho gaye.`);
        }}>
          <p><strong>Hat jayega:</strong> naam, phone, pata, note, haazri aur call ka record.</p>
          <p><strong>Bacha rahega:</strong> {member.payments.length} payment, "Hataya gaya member" ke naam se, taaki kul hisaab sahi rahe.</p>
          <p>Yeh wapas nahi aa sakta. Sirf list se hatana ho to archive karein.</p>
        </Confirm>
      )}
    </Page>
  );
}

export function Member({id, editing}) {
  const {data, error, reload} = useData(`/api/members/${id}`);
  if (data) return editing ? <MemberForm member={data.member} /> : <MemberPage member={data.member} />;
  return (
    <Page title="Member" backTo="/members" backText="Members par wapas">
      {!error ? <Loading rows={5} /> : error.code === "not_found"
        ? <div className="state"><p className="state-title">Yeh member nahi mila.</p><p>Shayad delete ho chuka hai.</p><div
          className="buttons"><ButtonLink to="/members">Members dekhein</ButtonLink></div></div>
        : <LoadError error={error} retry={reload} />}
    </Page>
  );
}
