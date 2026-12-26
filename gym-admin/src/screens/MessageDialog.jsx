import {useState} from "react";
import {Button} from "../ui/Button.jsx";
import {Dialog} from "../ui/Dialog.jsx";
import {useSession} from "../data/session.jsx";
import {MESSAGE_NAMES, messageKind, messageText} from "../logic/message.js";
import {WhatsAppLink} from "./Reach.jsx";

// Only messages that make sense for this person right now.
function kindsFor(row, lead) {
  if (lead) return ["lead"];
  return ["due", "ending", "ended", "missing", "welcome", "birthday"].filter(kind => (
    kind === "due" ? row.due > 0
      : kind === "ending" ? ["active", "ending"].includes(row.status)
        : kind === "ended" ? row.status === "ended"
          : kind === "missing" ? row.lastVisit && !row.cameToday
            : kind === "birthday" ? row.birthDate
              : true
  ));
}

export function MessageDialog({person, lead, onClose, onUse}) {
  const {gym, today} = useSession();
  const kinds = kindsFor(person, lead);
  const first = messageKind(person, {lead});
  const [kind, setKind] = useState(kinds.includes(first) ? first : kinds[0]);
  const ready = messageText({row: person, gym, today, kind});
  const [typed, setTyped] = useState(null);
  // onUse closes this dialog; waiting a moment lets the browser follow the link first.
  const text = typed ?? ready;
  return (
    <Dialog title={`${person.name} ko WhatsApp`} onClose={onClose} dirty={typed !== null && typed !== ready}>
      {kinds.length > 1 && (
        <fieldset className="field choices">
          <legend>Kaun sa message</legend>
          <div className="choice-row">
            {kinds.map(each => (
              <label key={each} className="choice">
                <input type="radio" name="message-kind" checked={kind === each} onChange={() => { setKind(each); setTyped(null); }} />
                <span>{MESSAGE_NAMES[each]}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div className="field">
        <label htmlFor="message-text">Message</label>
        <p className="hint" id="message-hint">Yahan badal sakte hain. WhatsApp khulne ke baad bhejna aapko hi hai.</p>
        <textarea id="message-text" aria-describedby="message-hint" rows={8} value={text} onChange={event => setTyped(event.target.value)} />
      </div>
      <div className="buttons dialog-foot">
        {typed !== null && typed !== ready && <Button onClick={() => setTyped(null)}>Pehle jaisa karein</Button>}
        <WhatsAppLink look="primary" person={person} text={text} onUse={() => setTimeout(onUse)}>WhatsApp kholein</WhatsAppLink>
      </div>
    </Dialog>
  );
}
