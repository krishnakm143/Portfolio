import {useId} from "react";
import {FormThumb} from "./FormView.jsx";

export default function Field({label, hint, error, unit, ...input}) {
  const id = useId();
  const notes = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ");
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="field-box">
        <input id={id} aria-invalid={error ? true : undefined} aria-describedby={notes || undefined} autoComplete="off" {...input} />
        {unit && <span className="unit">{unit}</span>}
      </div>
      {hint && <p className="hint" id={`${id}-hint`}>{hint}</p>}
      {error && <p className="error" id={`${id}-error`}>{error}</p>}
    </div>
  );
}

export function Choice({legend, options, value, onChange, error, columns = 1, figure}) {
  const name = useId();
  return (
    <fieldset className="choice" aria-describedby={error ? `${name}-error` : undefined}>
      <legend>{legend}</legend>
      <div className="choice-list" style={{"--columns": columns}}>
        {options.map(option => (
          <label key={String(option.value)} className={option.image && "with-thumb"}>
            <input type="radio" name={name} checked={value === option.value} aria-invalid={error ? true : undefined} onChange={() => onChange(option.value)} />
            {option.image && <FormThumb id={option.image} figure={option.figure ?? figure} />}
            <span>
              <b>{option.label}</b>
              {option.note && <small>{option.note}</small>}
            </span>
          </label>
        ))}
      </div>
      {error && <p className="error" id={`${name}-error`}>{error}</p>}
    </fieldset>
  );
}
