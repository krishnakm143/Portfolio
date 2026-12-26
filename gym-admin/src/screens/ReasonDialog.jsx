import {post} from "../data/api.js";
import {saved} from "../data/saved.js";
import {useForm} from "../data/useForm.js";
import {Button} from "../ui/Button.jsx";
import {Dialog} from "../ui/Dialog.jsx";
import {Field, Problem} from "../ui/Field.jsx";
import {useNotice} from "../ui/Notice.jsx";

export function ReasonDialog({title, path, action, done, children, onClose}) {
  const say = useNotice();
  const form = useForm({
    initial: {reason: ""},
    check: values => ({reason: values.reason.trim() ? "" : "Wajah likhein, jaise: galat rakam."}),
    send: values => post(path, {reason: values.reason.trim()}),
    done(answer) {
      onClose();
      saved(answer);
      say(done);
    }
  });
  return (
    <Dialog title={title} onClose={onClose} dirty={form.dirty}>
      <form ref={form.formRef} onSubmit={form.submit} noValidate>
        {children}
        <Field form={form} name="reason" label="Wajah" maxLength={200} />
        <Problem form={form} />
        <div className="buttons dialog-foot">
          <Button onClick={onClose}>Rehne dein</Button>
          <Button type="submit" look="danger" busy={form.busy} busyText="Cancel ho raha hai">{action}</Button>
        </div>
      </form>
    </Dialog>
  );
}
