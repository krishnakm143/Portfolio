import {useState} from "react";
import {callDay, KIND_NAMES, OUTCOME_NAMES, shortDate} from "../logic/words.js";
import {showDate} from "../../shared/dates.js";

// A long history shows its newest lines first and the rest on a tap.
export function History({title, items, empty, render, limit = 4}) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, limit);
  return (
    <section className="history">
      <h2>{title}</h2>
      {items.length ? <ul className="lines">{shown.map(render)}</ul> : <p className="none">{empty}</p>}
      {items.length > limit && !all && <button type="button" className="text-button"
        onClick={() => setAll(true)}>Show all {items.length}</button>}
    </section>
  );
}

const dayOf = stamp => showDate(new Intl.DateTimeFormat("en-CA", {timeZone: "Asia/Kolkata"}).format(new Date(stamp)));

export function ContactHistory({contacts}) {
  return (
    <History title="Calls and messages" items={contacts} empty="No calls or messages yet." render={contact => (
      <li key={contact.id}>
        <div className="line-main">
          <p><strong>{OUTCOME_NAMES[contact.outcome]}</strong></p>
          <p className="quiet">{KIND_NAMES[contact.kind]}, {dayOf(contact.createdAt)}{contact.createdBy && `, ${contact.createdBy}`}</p>
          {contact.note && <p className="typed">{contact.note}</p>}
          {contact.nextFollowUpOn && <p className="quiet">Next call {shortDate(contact.nextFollowUpOn)}</p>}
        </div>
      </li>
    )} />
  );
}

export const NextCall = ({day, today}) => <p className="next-call" data-late={day && day < today ? true : undefined}>{callDay(day, today)}</p>;
