import {useRef, useState} from "react";
import {addDays} from "../../shared/dates.js";
import {DEFAULT_TEMPLATES, fillTemplate, TEMPLATE_KINDS} from "../../shared/messages.js";
import {put} from "../data/api.js";
import {useSession} from "../data/session.jsx";
import {useForm} from "../data/useForm.js";
import {changedOnly} from "../logic/input.js";
import {MESSAGE_NAMES, messageValues, PLACES} from "../logic/message.js";
import {Button} from "../ui/Button.jsx";
import {Field, Problem} from "../ui/Field.jsx";
import {useNotice} from "../ui/Notice.jsx";
import {Page} from "../ui/Page.jsx";

const sample = today => ({
  row: {name: "Asha Verma", due: 1200, planName: "3 months", endsOn: addDays(today, 5), daysLeft: 5, lastVisit: addDays(today, -9)},
  payment: {amount: 1500, receiptNo: 104}
});

export function Messages() {
  const {gym, today, update} = useSession();
  const say = useNotice();
  const [kind, setKind] = useState("due");
  const box = useRef(null);
  const form = useForm({
    initial: {...DEFAULT_TEMPLATES, ...gym.templates},
    draft: "messages",
    check: values => ({[kind]: values[kind].trim() ? "" : "Write a message, or bring back the original."}),
    send: values => put("/api/settings", {templates: changedOnly(values, gym.templates)}),
    done(answer) {
      update(answer);
      say("Messages saved.");
    }
  });
  const text = form.values[kind];
  const unsaved = TEMPLATE_KINDS.filter(each => form.values[each] !== gym.templates[each]);

  function insert(place) {
    const area = box.current.querySelector("textarea");
    const [start, end] = [area.selectionStart, area.selectionEnd];
    form.set(kind, `${text.slice(0, start)}{${place}}${text.slice(end)}`);
    requestAnimationFrame(() => {
      area.focus();
      area.setSelectionRange(start + place.length + 2, start + place.length + 2);
    });
  }

  return (
    <Page title="WhatsApp messages" backTo="/more" className="page-form page-messages">
      <form className="wide-form" ref={form.formRef} onSubmit={form.submit} noValidate>
        <fieldset className="field choices">
          <legend>Which message</legend>
          <div className="choice-row">
            {TEMPLATE_KINDS.map(each => (
              <label key={each} className="choice">
                <input type="radio" name="kind" checked={kind === each} onChange={() => setKind(each)} />
                <span>{MESSAGE_NAMES[each]}{unsaved.includes(each) ? " (not saved)" : ""}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div ref={box}>
          <Field form={form} name={kind} label={`${MESSAGE_NAMES[kind]} message`} as="textarea" rows={7} maxLength={1000} />
          <div className="places" role="group" aria-label="Add to the message">
            <p className="hint">Tap to add it to the message. The real name and amount are filled in when you send.</p>
            {PLACES.map(([place, name]) => <button key={place} type="button" className="place" onClick={() => insert(place)}>{name}</button>)}
          </div>
        </div>
        <div className="preview">
          <h2>What the member will see</h2>
          <p className="bubble" role="status">{fillTemplate(text, messageValues({...sample(today), gym, today, kind}))}</p>
          <p className="hint">If something is missing, such as the UPI ID, that line is left out.</p>
        </div>
        <Problem form={form} />
        <div className="buttons form-foot">
          {text !== DEFAULT_TEMPLATES[kind] && <Button onClick={() => form.set(kind, DEFAULT_TEMPLATES[kind])}>Bring back the original message</Button>}
          <Button type="submit" look="primary" busy={form.busy}
            busyText="Saving">{unsaved.length > 1 ? `Save ${unsaved.length} messages` : "Save message"}</Button>
        </div>
      </form>
    </Page>
  );
}
