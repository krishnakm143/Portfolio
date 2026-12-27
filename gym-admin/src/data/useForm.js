import {useEffect, useRef, useState} from "react";
import {readDraft, writeDraft} from "./drafts.js";

const changed = (a, b) => Object.keys(a).some(key => a[key] !== b[key]);

export function useForm({initial, check = () => ({}), send, done, draft}) {
  const [start, setStart] = useState(initial);
  const [saved] = useState(() => readDraft(draft));
  const [values, setValues] = useState(() => ({...initial, ...saved}));
  const [errors, setErrors] = useState({});
  const [problem, setProblem] = useState(null);
  const [busy, setBusy] = useState(false);
  const [focusRound, setFocusRound] = useState(0);
  const busyNow = useRef(false);
  const formRef = useRef(null);
  const dirty = changed(values, start);

  useEffect(() => { writeDraft(draft, dirty ? values : null); }, [draft, dirty, values]);

  useEffect(() => {
    if (focusRound) formRef.current?.querySelector("[aria-invalid=true], [data-invalid=true] input")?.focus();
  }, [focusRound]);

  function set(name, value) {
    const next = typeof name === "object" ? name : {[name]: value};
    setValues(now => ({...now, ...next}));
    setErrors(now => {
      const left = {...now};
      Object.keys(next).forEach(key => delete left[key]);
      return left;
    });
  }

  function blur(name) {
    if (!values[name]) return;
    const found = check(values)[name];
    setErrors(now => ({...now, [name]: found}));
  }

  async function submit(event, extra) {
    event?.preventDefault();
    event?.stopPropagation();
    if (busyNow.current) return;
    const found = check(values);
    setErrors(found);
    if (Object.values(found).some(Boolean)) {
      setProblem(null);
      setFocusRound(now => now + 1);
      return;
    }
    busyNow.current = true;
    setBusy(true);
    setProblem(null);
    try {
      const answer = await send(values, extra);
      writeDraft(draft, null);
      setStart(values);
      done?.(answer, values);
    } catch (error) {
      if (!error.code) throw error;
      setProblem(error);
      if (error.fields) {
        // The server names nested fields as "payment.amount"; the forms are flat.
        const flat = Object.fromEntries(Object.entries(error.fields).map(([key, text]) => [key.split(".").pop(), text]));
        setErrors(flat);
        setFocusRound(now => now + 1);
      }
    } finally {
      busyNow.current = false;
      setBusy(false);
    }
  }

  function reset(next = initial) {
    writeDraft(draft, null);
    setStart(next);
    setValues(next);
    setErrors({});
    setProblem(null);
  }

  return {values, set, blur, errors, problem, setProblem, busy, dirty, submit, reset, formRef, fromDraft: Boolean(saved)};
}
