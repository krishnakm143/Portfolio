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
  row: {name: "Asha Verma", due: 1200, planName: "3 mahine", endsOn: addDays(today, 5), daysLeft: 5, lastVisit: addDays(today, -9)},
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
    check: values => ({[kind]: values[kind].trim() ? "" : "Message likhein, ya pehle wala wapas layein."}),
    send: values => put("/api/settings", {templates: changedOnly(values, gym.templates)}),
    done(answer) {
      update(answer);
      say("Messages save ho gaye.");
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
          <legend>Kaun sa message</legend>
          <div className="choice-row">
            {TEMPLATE_KINDS.map(each => (
              <label key={each} className="choice">
                <input type="radio" name="kind" checked={kind === each} onChange={() => setKind(each)} />
                <span>{MESSAGE_NAMES[each]}{unsaved.includes(each) ? " (save baaki)" : ""}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div ref={box}>
          <Field form={form} name={kind} label={`${MESSAGE_NAMES[kind]} ka message`} as="textarea" rows={7} maxLength={1000} />
          <div className="places" role="group" aria-label="Message mein jodein">
            <p className="hint">Dabayein, message mein jud jayega. Bhejte waqt asli naam aur rakam aa jayegi.</p>
            {PLACES.map(([place, name]) => <button key={place} type="button" className="place" onClick={() => insert(place)}>{name}</button>)}
          </div>
        </div>
        <div className="preview">
          <h2>Member ko aisa dikhega</h2>
          <p className="bubble" role="status">{fillTemplate(text, messageValues({...sample(today), gym, today, kind}))}</p>
          <p className="hint">Jis line ki jankari na ho, jaise UPI ID, woh line hat jati hai.</p>
        </div>
        <Problem form={form} />
        <div className="buttons form-foot">
          {text !== DEFAULT_TEMPLATES[kind] && <Button onClick={() => form.set(kind, DEFAULT_TEMPLATES[kind])}>Shuru wala message wapas layein</Button>}
          <Button type="submit" look="primary" busy={form.busy}
            busyText="Save ho raha hai">{unsaved.length > 1 ? `${unsaved.length} messages save karein` : "Message save karein"}</Button>
        </div>
      </form>
    </Page>
  );
}
