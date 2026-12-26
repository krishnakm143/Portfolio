import {Link} from "../data/router.js";

const looks = (look, className) => ["button", look && `button-${look}`, className].filter(Boolean).join(" ");

export function Button({look, busy = false, busyText = "Please wait", className, children, onClick, type = "button", ...rest}) {
  return (
    <button type={type} className={looks(look, className)} aria-disabled={busy || undefined} onClick={event => {
      if (busy) event.preventDefault();
      else onClick?.(event);
    }} {...rest}>
      {busy ? <><span className="spinner" aria-hidden="true" />{busyText}</> : children}
    </button>
  );
}

export function ButtonLink({look, className, to, ...rest}) {
  return to ? <Link to={to} className={looks(look, className)} {...rest} /> : <a className={looks(look, className)} {...rest} />;
}
