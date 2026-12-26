import {post} from "../data/api.js";
import {useSession} from "../data/session.jsx";
import {useForm} from "../data/useForm.js";
import {Button} from "../ui/Button.jsx";
import {Problem} from "../ui/Field.jsx";
import {useNotice} from "../ui/Notice.jsx";
import {Page} from "../ui/Page.jsx";
import {newPasswordError, PasswordField} from "../ui/PasswordField.jsx";

export function Password() {
  const {user, update} = useSession();
  const say = useNotice();
  const form = useForm({
    initial: {current: "", next: ""},
    check: values => ({current: values.current ? "" : "Abhi wala password likhein.", next: newPasswordError(values.next)}),
    send: values => post("/api/password", values),
    done(answer) {
      update(answer);
      form.reset();
      say("Password badal gaya. Doosre phone aur laptop se logout ho gaya.");
    }
  });
  return (
    <Page title="Password badlein" backTo="/more" className="page-form">
      <form className="wide-form" ref={form.formRef} onSubmit={form.submit} noValidate>
        <input type="text" name="username" autoComplete="username" defaultValue={user.username} hidden readOnly />
        <PasswordField form={form} name="current" label="Abhi wala password" autoComplete="current-password" />
        <PasswordField form={form} name="next" label="Naya password" hint="Kam se kam 8 akshar." autoComplete="new-password" />
        <Problem form={form} />
        <div className="buttons form-foot"><Button type="submit" look="primary" busy={form.busy}
          busyText="Badal raha hai">Password badlein</Button></div>
      </form>
    </Page>
  );
}
