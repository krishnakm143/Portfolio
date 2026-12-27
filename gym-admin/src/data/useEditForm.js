import {useRef, useState} from "react";
import {patch} from "./api.js";
import {changedOnly} from "../logic/input.js";
import {useForm} from "./useForm.js";

// Editing a saved record: sends only what changed, and stops when someone else saved in between.
export function useEditForm({name, path, record, toValues, toBody = values => values, check, done}) {
  const [start, setStart] = useState(() => toValues(record));
  const version = useRef(record.version);
  const [draft] = useState(`${name}-${record.id}-${record.version}`);
  const form = useForm({
    initial: start,
    check,
    draft,
    async send(values, extra) {
      const save = () => patch(path, {...toBody(changedOnly(values, start)), ...extra, version: version.current});
      try {
        return await save();
      } catch (error) {
        // A call logged meanwhile also counts as a change. When these details are untouched there is nothing to ask.
        const theirs = error.code === "conflict" && toValues(error.current);
        if (!theirs || Object.keys(changedOnly(theirs, start)).length) throw error;
        version.current = error.current.version;
        return save();
      }
    },
    done
  });
  const current = form.problem?.code === "conflict" ? form.problem.current : null;
  const conflict = current && {
    form,
    start,
    current: toValues(current),
    onMine() {
      version.current = current.version;
      form.submit();
    },
    onTheirs() {
      version.current = current.version;
      setStart(toValues(current));
      form.reset(toValues(current));
    }
  };
  return {form, conflict};
}
