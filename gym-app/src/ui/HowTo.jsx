import Dialog from "./Dialog.jsx";
import FormView from "./FormView.jsx";
import {exercise} from "../logic/exercises.js";

export default function HowTo({id, onClose}) {
  const {name, cue} = exercise(id);
  return (
    <Dialog title={name} onClose={onClose}>
      <FormView id={id} />
      <p>{cue}</p>
      <div className="actions"><button type="button" onClick={onClose}>Close</button></div>
    </Dialog>
  );
}
