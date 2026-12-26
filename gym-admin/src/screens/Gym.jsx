import {upiUri} from "../../shared/upi.js";
import {put} from "../data/api.js";
import {useSession} from "../data/session.jsx";
import {useForm} from "../data/useForm.js";
import {Button} from "../ui/Button.jsx";
import {Field, Problem} from "../ui/Field.jsx";
import {useNotice} from "../ui/Notice.jsx";
import {Page} from "../ui/Page.jsx";
import {QrCode} from "../ui/QrCode.jsx";

const UPI = /^[\w.-]{2,}@[a-z][a-z0-9.-]+$/i;

export function Gym() {
  const {gym, update} = useSession();
  const say = useNotice();
  const form = useForm({
    initial: {gymName: gym.name, gymPhone: gym.phone ?? "", upiId: gym.upiId ?? "", upiName: gym.upiName ?? ""},
    draft: "gym",
    check: values => ({
      gymName: values.gymName.trim() ? "" : "Gym ka naam likhein.",
      upiId: !values.upiId.trim() || UPI.test(values.upiId.trim()) ? "" : "UPI ID aisi hoti hai: naam@bank"
    }),
    send: values => put("/api/settings", Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value.trim()]))),
    done(answer) {
      update(answer);
      say("Gym ki details save ho gayi.");
    }
  });
  const upiId = form.values.upiId.trim();
  return (
    <Page title="Gym aur UPI" backTo="/more" className="page-form">
      <form className="wide-form" ref={form.formRef} onSubmit={form.submit} noValidate>
        <Field form={form} name="gymName" label="Gym ka naam" maxLength={80} hint="Receipt aur WhatsApp message mein yahi naam jata hai." />
        <Field form={form} name="gymPhone" label="Gym ka phone" optional type="tel" maxLength={20} />
        <Field form={form} name="upiId" label="UPI ID" optional maxLength={100} hint="Isse har payment par QR code banta hai. Jaise: gymname@bank"
          autoCapitalize="none" autoCorrect="off" spellCheck="false" inputMode="email" />
        <Field form={form} name="upiName" label="UPI par naam" optional maxLength={80} hint="Bank account mein jo naam hai." />
        {UPI.test(upiId) && (
          <div className="upi">
            <QrCode text={upiUri({id: upiId, name: form.values.upiName.trim() || form.values.gymName, note: "Test"})}
              label="UPI ID jaanchne ka QR code" />
            <p>Save karne se pehle apne phone se scan karke dekh lein: naam sahi aana chahiye.</p>
          </div>
        )}
        <Problem form={form} />
        <div className="buttons form-foot"><Button type="submit" look="primary" busy={form.busy}
          busyText="Save ho raha hai">Details save karein</Button></div>
      </form>
    </Page>
  );
}
