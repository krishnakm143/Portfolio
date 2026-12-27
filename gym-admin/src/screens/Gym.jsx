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
      gymName: values.gymName.trim() ? "" : "Enter the gym's name.",
      upiId: !values.upiId.trim() || UPI.test(values.upiId.trim()) ? "" : "A UPI ID looks like this: name@bank"
    }),
    send: values => put("/api/settings", Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value.trim()]))),
    done(answer) {
      update(answer);
      say("Gym details saved.");
    }
  });
  const upiId = form.values.upiId.trim();
  return (
    <Page title="Gym and UPI" backTo="/more" className="page-form">
      <form className="wide-form" ref={form.formRef} onSubmit={form.submit} noValidate>
        <Field form={form} name="gymName" label="Gym's name" maxLength={80} hint="This name goes on receipts and WhatsApp messages." />
        <Field form={form} name="gymPhone" label="Gym's phone" optional type="tel" maxLength={20} />
        <Field form={form} name="upiId" label="UPI ID" optional maxLength={100} hint="Used to make a QR code for every payment. For example: gymname@bank"
          autoCapitalize="none" autoCorrect="off" spellCheck="false" inputMode="email" />
        <Field form={form} name="upiName" label="Name on UPI" optional maxLength={80} hint="The name on the bank account." />
        {UPI.test(upiId) && (
          <div className="upi">
            <QrCode text={upiUri({id: upiId, name: form.values.upiName.trim() || form.values.gymName, note: "Test"})}
              label="QR code to check your UPI ID" />
            <p>Before you save, scan this with your phone and check that the right name appears.</p>
          </div>
        )}
        <Problem form={form} />
        <div className="buttons form-foot"><Button type="submit" look="primary" busy={form.busy}
          busyText="Saving">Save details</Button></div>
      </form>
    </Page>
  );
}
