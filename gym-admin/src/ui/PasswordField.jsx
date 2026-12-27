import {useState} from "react";
import {Field} from "./Field.jsx";

export function PasswordField({what = "Password", ...props}) {
  const [shown, setShown] = useState(false);
  return (
    <div className="password">
      <Field type={shown ? "text" : "password"} maxLength={200} autoCapitalize="none" autoCorrect="off" spellCheck="false" {...props} />
      <button type="button" className="text-button" aria-pressed={shown}
        onClick={() => setShown(!shown)}>{shown ? "Hide" : "Show"} {what.toLowerCase()}</button>
    </div>
  );
}

export const newPasswordError = text => (text.length >= 8 ? "" : "Use at least 8 characters.");
export const usernameError = text => (/^[a-z0-9][a-z0-9._-]{2,29}$/i.test(text.trim()) ? "" : "Use 3 to 30 characters: a-z, 0-9, dot or dash. No spaces.");
