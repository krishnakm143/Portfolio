import {useRef} from "react";
import {useSession} from "../data/session.jsx";
import {useContact} from "../data/useContact.js";
import {Link} from "../data/router.js";
import {SECTIONS} from "../logic/callList.js";
import {messageKind, messageText} from "../logic/message.js";
import {callDay, figureOf, nextAction, reasonWords, shortDate} from "../logic/words.js";
import {Button} from "../ui/Button.jsx";
import {Figure} from "../ui/Figure.jsx";
import {ContactForm} from "./ContactForm.jsx";
import {CallLink, showPhone, WhatsAppLink} from "./Reach.jsx";

const TONES = Object.fromEntries(SECTIONS.map(({key, tone}) => [key, tone]));

// The figure already gives the first reason, so the line beside it holds the plan and whatever else is true.
function words({row, reasons, lead}, today) {
  if (lead) return [reasonWords("followUps", row, today)];
  const rest = reasons.slice(1);
  if (row.due > 0 && !reasons.includes("due")) rest.push("due");
  if (reasons[0] === "followUps" && row.status === "ended" && !rest.includes("ended")) rest.push("ended");
  const told = rest.includes("ended") || rest.includes("ending");
  const plan = row.planName && (told ? row.planName : `${row.planName}, ${row.daysLeft < 0 ? "ended" : "until"} ${shortDate(row.endsOn)}`);
  const next = row.nextFollowUpOn > today && callDay(row.nextFollowUpOn, today);
  return [...rest.map(reason => reasonWords(reason, row, today)), plan, next].filter(Boolean);
}

export function CallRow({person, today, onPayment, onRenew}) {
  const {row, section, reasons, lead} = person;
  const {gym} = useSession();
  const item = useRef(null);
  const contact = useContact(person.key, item);
  const kind = messageKind(row, {section, lead});
  const action = nextAction(row, reasons, lead);
  const path = lead ? `/enquiry/${row.id}` : `/members/${row.id}`;

  return (
    <li className="call-row" ref={item}>
      <Figure tone={TONES[section]} {...figureOf(section, row, today)} />
      <div className="call-who">
        <Link to={path} className="name">{row.name}</Link>
        <p className="why">{words(person, today).map(text => <span key={text}>{text}</span>)}</p>
        {contact.via === "call" && <p className="phone">{showPhone(row.phone)}</p>}
      </div>
      <div className="call-actions">
        <CallLink person={row} onUse={() => contact.open("call")} />
        <WhatsAppLink person={row} text={messageText({row, gym, today, kind})} onUse={() => contact.open("whatsapp")} />
        {action === "payment" && <Button aria-label={`Payment ${row.name}`} onClick={() => onPayment(row)}>Payment</Button>}
        {action === "renew" && <Button aria-label={`Renew ${row.name}`} onClick={() => onRenew(row)}>Renew</Button>}
        {action === "note" && <Button aria-label={`Note ${row.name}`} aria-expanded={contact.via === "note"}
          onClick={() => (contact.via === "note" ? contact.close() : contact.open("note"))}>Note</Button>}
      </div>
      {contact.via && <ContactForm key={contact.via} person={row} lead={lead} {...contact.form} />}
    </li>
  );
}
