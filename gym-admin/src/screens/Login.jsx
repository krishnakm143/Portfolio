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
    check: values => ({username: values.username.trim() ? "" : "Enter your username.", password: values.password ? "" : "Enter your password."}),
    send: values => post("/api/login", {username: values.username.trim(), password: values.password}),
    done: enter
  });
  return (
    <form ref={form.formRef} onSubmit={form.submit} noValidate>
      <Field form={form} name="username" label="Username" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck="false" />
      <PasswordField form={form} name="password" label="Password" autoComplete="current-password" data-first />
      <Problem form={form} plain />
      <div className="buttons"><Button type="submit" look="primary" busy={form.busy} busyText="Logging in">Log in</Button></div>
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
    <p className="quiet">Forgot your password? The owner can set a new one in "More, Logins".</p>
  </Door>
);

// Opens above whatever is on screen, so a half-filled form underneath stays as it is.
export function LoginAgain() {
  const {user, leave} = useSession();
  return (
    <Dialog title="Log in again" closable={false} className="login-dialog">
      <p className="lead-in">Your login has expired. What you typed is safe below. Log in, then save it.</p>
      <LoginForm username={user?.username} />
      <button type="button" className="text-button" onClick={leave}>Leave without saving</button>
    </Dialog>
  );
}

export function Setup() {
  const {enter} = useSession();
  const form = useForm({
    initial: {gymName: "", name: "", username: "", password: "", setupKey: ""},
    check: values => ({
      gymName: values.gymName.trim() ? "" : "Enter the gym's name.",
      name: nameError(values.name),
      username: usernameError(values.username),
      password: newPasswordError(values.password),
      setupKey: values.setupKey.trim() ? "" : "Enter the setup key."
    }),
    send: values => post("/api/setup", {...values, setupKey: values.setupKey.trim(), username: values.username.trim()}),
    done: enter
  });
  return (
    <Door title="Set up your gym">
      <p>You only do this once. After this you can create logins for your staff yourself.</p>
      <form ref={form.formRef} onSubmit={form.submit} noValidate>
        <Field form={form} name="gymName" label="Gym's name" maxLength={80} />
        <Field form={form} name="name" label="Your name" maxLength={80} autoComplete="name" />
        <Field form={form} name="username" label="Username" hint="You will log in with this. For example: owner" autoComplete="username" autoCapitalize="none"
          autoCorrect="off" spellCheck="false" />
        <PasswordField form={form} name="password" label="Password" hint="At least 8 characters." autoComplete="new-password" />
        <PasswordField form={form} name="setupKey" label="Setup key" what="Setup key" hint="Ask the person who installed this software."
          autoComplete="off" />
        <Problem form={form} plain />
        <div className="buttons"><Button type="submit" look="primary" busy={form.busy} busyText="Setting up">Start</Button></div>
      </form>
    </Door>
  );
}
