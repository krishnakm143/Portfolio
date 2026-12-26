import {useState} from "react";
import {patch, post} from "../data/api.js";
import {saved} from "../data/saved.js";
import {useSession} from "../data/session.jsx";
import {useData} from "../data/store.js";
import {useAction} from "../data/useAction.js";
import {useForm} from "../data/useForm.js";
import {nameError} from "../logic/input.js";
import {Button} from "../ui/Button.jsx";
import {Dialog} from "../ui/Dialog.jsx";
import {Choices, Field, Problem} from "../ui/Field.jsx";
import {useNotice} from "../ui/Notice.jsx";
import {Page} from "../ui/Page.jsx";
import {newPasswordError, PasswordField, usernameError} from "../ui/PasswordField.jsx";
import {LoadError, Loading} from "../ui/States.jsx";

const ROLES = [["staff", "Staff"], ["owner", "Owner"]];

function LoginDialog({login, onClose}) {
  const say = useNotice();
  const {user} = useSession();
  const form = useForm({
    initial: {name: login?.name ?? "", username: login?.username ?? "", role: login?.role ?? "staff", password: ""},
    check: values => ({
      name: nameError(values.name),
      username: usernameError(values.username),
      password: !login || values.password ? newPasswordError(values.password) : ""
    }),
    send: ({password, ...values}) => {
      const body = {...values, name: values.name.trim(), username: values.username.trim(), ...(password && {password})};
      return login ? patch(`/api/users/${login.id}`, body) : post("/api/users", {...body, active: true});
    },
    done(answer) {
      onClose();
      saved();
      say(`${answer.user.name}: login save ho gaya.`);
    }
  });
  return (
    <Dialog title={login ? `${login.name} ka login` : "Naya login"} onClose={onClose} dirty={form.dirty}>
      <form ref={form.formRef} onSubmit={form.submit} noValidate>
        <Field form={form} name="name" label="Naam" maxLength={80} />
        <Field form={form} name="username" label="Username" maxLength={30} autoCapitalize="none" autoCorrect="off" spellCheck="false" />
        {login?.id !== user.id && <Choices form={form} name="role" label="Kaun hai" options={ROLES} />}
        <p className="tip">Staff payment le sakte hain aur member jod sakte hain. Delete, payment cancel, plan, message aur login sirf owner badal sakte hain.</p>
        <PasswordField form={form} name="password" label={login ? "Naya password" : "Password"} optional={Boolean(login)}
          hint={login ? "Khaali chhodein to purana chalta rahega. Badla to unhe phir login karna hoga." : "Kam se kam 8 akshar. Unhe bata dein."} autoComplete="new-password" />
        <Problem form={form} />
        <div className="buttons dialog-foot"><Button type="submit" look="primary" busy={form.busy}
          busyText="Save ho raha hai">Login save karein</Button></div>
      </form>
    </Dialog>
  );
}

function LoginLine({login, mine, onEdit}) {
  const say = useNotice();
  const turn = useAction(async () => {
    await patch(`/api/users/${login.id}`, {active: !login.active});
    saved();
    say(login.active ? `${login.name}: login band. Har phone se logout ho gaya.` : `${login.name}: login phir chalu.`);
  }, error => say(error.message));
  return (
    <li data-off={!login.active || undefined}>
      <div className="line-main">
        <p><strong>{login.name}</strong>{mine ? " (aap)" : ""}</p>
        <p className="quiet">{login.username}, {login.role === "owner" ? "owner" : "staff"}{login.active ? "" : ". Band hai"}</p>
      </div>
      <div className="line-actions">
        <Button look="quiet" aria-label={`${login.name} ka login badlein`} onClick={onEdit}>Badlein</Button>
        {!mine && <Button look="quiet" aria-label={`${login.name} ka login ${login.active ? "band" : "chalu"} karein`} busy={turn.busy}
          onClick={turn.run}>{login.active ? "Band karein" : "Chalu karein"}</Button>}
      </div>
    </li>
  );
}

export function Logins() {
  const {user} = useSession();
  const {data, error, reload} = useData("/api/users");
  const [dialog, setDialog] = useState(null);
  return (
    <Page title="Logins" backTo="/more" action={<Button look="primary" onClick={() => setDialog({})}>Login jodein</Button>}>
      {error && !data && <LoadError error={error} retry={reload} />}
      {!data && !error && <Loading rows={3} />}
      {data && <div className="register"><ul className="lines">{data.users.map(login => <LoginLine key={login.id} login={login}
        mine={login.id === user.id} onEdit={() => setDialog({login})} />)}</ul></div>}
      {dialog && <LoginDialog login={dialog.login} onClose={() => setDialog(null)} />}
    </Page>
  );
}
