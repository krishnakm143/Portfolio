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
    check: values => ({current: values.current ? "" : "Enter your current password.", next: newPasswordError(values.next)}),
    send: values => post("/api/password", values),
    done(answer) {
      update(answer);
      form.reset();
      say("Password changed. Your other phones and computers are logged out.");
    }
  });
  return (
    <Page title="Change password" backTo="/more" className="page-form">
      <form className="wide-form" ref={form.formRef} onSubmit={form.submit} noValidate>
        <input type="text" name="username" autoComplete="username" defaultValue={user.username} hidden readOnly />
        <PasswordField form={form} name="current" label="Current password" autoComplete="current-password" />
        <PasswordField form={form} name="next" label="New password" hint="At least 8 characters." autoComplete="new-password" />
        <Problem form={form} />
        <div className="buttons form-foot"><Button type="submit" look="primary" busy={form.busy}
          busyText="Changing">Change password</Button></div>
      </form>
    </Page>
  );
}
