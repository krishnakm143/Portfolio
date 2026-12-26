import {useState} from "react";
import {useAction} from "../data/useAction.js";
import {Button} from "../ui/Button.jsx";
import {Dialog} from "../ui/Dialog.jsx";

export function Confirm({title, action, busyText, work, onClose, children}) {
  const [problem, setProblem] = useState(null);
  const run = useAction(async () => {
    setProblem(null);
    await work();
  }, setProblem);
  return (
    <Dialog title={title} onClose={onClose}>
      {children}
      {problem && <p className="problem" role="alert">{problem.message}</p>}
      <div className="buttons dialog-foot">
        <Button data-first onClick={onClose}>Rehne dein</Button>
        <Button look="danger" busy={run.busy} busyText={busyText} onClick={run.run}>{action}</Button>
      </div>
    </Dialog>
  );
}
