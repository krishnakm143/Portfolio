import {useId} from "react";
import {Link} from "../data/router.js";

export function Field({form, name, label, hint, optional, as: Tag = "input", children, className = "", ...rest}) {
  const id = useId();
  const error = form.errors[name];
  const described = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div className={`field ${className}`}>
      <label htmlFor={id}>{label}{optional && <span className="optional"> (chahein to)</span>}</label>
      {hint && <p className="hint" id={`${id}-hint`}>{hint}</p>}
      <Tag id={id} name={name} value={form.values[name] ?? ""} autoComplete="off" aria-invalid={error ? true : undefined}
        aria-describedby={described} onChange={event => form.set(name, event.target.value)} onBlur={() => form.blur(name)} {...rest}>
        {children}
      </Tag>
      {error && <p className="field-error" id={`${id}-error`}>{error}</p>}
    </div>
  );
}

export const RupeeField = props => (
  <Field inputMode="numeric" maxLength={12} className="rupee-field" {...props} />
);

export function Choices({form, name, label, options, optional, onPick}) {
  const id = useId();
  const error = form.errors[name];
  return (
    <fieldset className="field choices" data-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined}>
      <legend>{label}{optional && <span className="optional"> (chahein to)</span>}</legend>
      <div className="choice-row">
        {options.map(([value, text]) => (
          <label key={value} className="choice">
            <input type="radio" name={`${id}-${name}`} value={value} checked={form.values[name] === value}
              onChange={() => (onPick ? onPick(value) : form.set(name, value))} />
            <span>{text}</span>
          </label>
        ))}
      </div>
      {error && <p className="field-error" id={`${id}-error`}>{error}</p>}
    </fieldset>
  );
}

// Problems that belong to no single field, right above the save button.
export function Problem({form, savedMember, plain = false, children}) {
  const {problem} = form;
  if (!problem || problem.code === "duplicate_phone") return null;
  if (problem.code === "conflict" && problem.current) {
    // An edit shows its own comparison; here an earlier try had been saved after all.
    if (!savedMember) return null;
    return (
      <div className="ask" role="alert">
        <p>{problem.message}</p>
        <div className="buttons"><Link to={`/members/${savedMember(problem.current)}`}
          className="button">Member ka page kholein</Link>{children}</div>
      </div>
    );
  }
  const text = problem.code === "login" && !plain ? "Login khatam ho gaya tha. Login karke phir save karein, likha hua yahin hai."
    : problem.fields ? "Laal nishaan wali jagah theek karein, phir save karein." : problem.message;
  return <p className="problem" role="alert">{text}</p>;
}
