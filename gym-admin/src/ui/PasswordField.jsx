import {useState} from "react";
import {Field} from "./Field.jsx";

export function PasswordField({what = "Password", ...props}) {
  const [shown, setShown] = useState(false);
  return (
    <div className="password">
      <Field type={shown ? "text" : "password"} maxLength={200} autoCapitalize="none" autoCorrect="off" spellCheck="false" {...props} />
      <button type="button" className="text-button" aria-pressed={shown}
        onClick={() => setShown(!shown)}>{what} {shown ? "chhupayein" : "dikhayein"}</button>
    </div>
  );
}

export const newPasswordError = text => (text.length >= 8 ? "" : "Kam se kam 8 akshar rakhein.");
export const usernameError = text => (/^[a-z0-9][a-z0-9._-]{2,29}$/i.test(text.trim()) ? "" : "3 se 30 akshar: a-z, 0-9, dot ya dash. Space nahi.");
