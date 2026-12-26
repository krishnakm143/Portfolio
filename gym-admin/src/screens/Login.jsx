import {post} from "../data/api.js";
import {useSession} from "../data/session.jsx";
import {useForm} from "../data/useForm.js";
import {nameError} from "../logic/input.js";
import {Button} from "../ui/Button.jsx";
import {Dialog} from "../ui/Dialog.jsx";
import {Field, Problem} from "../ui/Field.jsx";
import {newPasswordError, PasswordField, usernameError} from "../ui/PasswordField.jsx";

function LoginForm({username = ""}) {
  const {enter} = useSession();
  const form = useForm({
    initial: {username, password: ""},
    check: values => ({username: values.username.trim() ? "" : "Username likhein.", password: values.password ? "" : "Password likhein."}),
    send: values => post("/api/login", {username: values.username.trim(), password: values.password}),
    done: enter
  });
  return (
    <form ref={form.formRef} onSubmit={form.submit} noValidate>
      <Field form={form} name="username" label="Username" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck="false" />
      <PasswordField form={form} name="password" label="Password" autoComplete="current-password" data-first />
      <Problem form={form} plain />
      <div className="buttons"><Button type="submit" look="primary" busy={form.busy} busyText="Login ho raha hai">Login karein</Button></div>
    </form>
  );
}

function Door({title, children}) {
  return (
    <main className="door">
      <img src="/favicon.svg" alt="" width="56" height="56" />
      <h1 tabIndex={-1}>{title}</h1>
      {children}
    </main>
  );
}

export const Login = () => (
  <Door title="Gym register">
    <LoginForm />
    <p className="quiet">Password bhool gaye? Owner "More, Logins" se naya bana sakte hain.</p>
  </Door>
);

// Opens above whatever is on screen, so a half-filled form underneath stays as it is.
export function LoginAgain() {
  const {user, leave} = useSession();
  return (
    <Dialog title="Phir se login karein" closable={false} className="login-dialog">
      <p className="lead-in">Login ka samay khatam ho gaya. Jo likha tha woh neeche waisa hi hai, login ke baad save karein.</p>
      <LoginForm username={user?.username} />
      <button type="button" className="text-button" onClick={leave}>Likha hua chhod kar bahar jayein</button>
    </Dialog>
  );
}

export function Setup() {
  const {enter} = useSession();
  const form = useForm({
    initial: {gymName: "", name: "", username: "", password: "", setupKey: ""},
    check: values => ({
      gymName: values.gymName.trim() ? "" : "Gym ka naam likhein.",
      name: nameError(values.name),
      username: usernameError(values.username),
      password: newPasswordError(values.password),
      setupKey: values.setupKey.trim() ? "" : "Setup key likhein."
    }),
    send: values => post("/api/setup", {...values, setupKey: values.setupKey.trim(), username: values.username.trim()}),
    done: enter
  });
  return (
    <Door title="Apna gym shuru karein">
      <p>Yeh ek hi baar karna hai. Iske baad staff ke login aap khud bana sakte hain.</p>
      <form ref={form.formRef} onSubmit={form.submit} noValidate>
        <Field form={form} name="gymName" label="Gym ka naam" maxLength={80} />
        <Field form={form} name="name" label="Aapka naam" maxLength={80} autoComplete="name" />
        <Field form={form} name="username" label="Username" hint="Isi se login karenge. Jaise: owner" autoComplete="username" autoCapitalize="none"
          autoCorrect="off" spellCheck="false" />
        <PasswordField form={form} name="password" label="Password" hint="Kam se kam 8 akshar." autoComplete="new-password" />
        <PasswordField form={form} name="setupKey" label="Setup key" what="Setup key" hint="Jisne software lagaya hai, unse milegi."
          autoComplete="off" />
        <Problem form={form} plain />
        <div className="buttons"><Button type="submit" look="primary" busy={form.busy} busyText="Ban raha hai">Gym shuru karein</Button></div>
      </form>
    </Door>
  );
}
