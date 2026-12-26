import Dialog from "./Dialog.jsx";
import FormView from "./FormView.jsx";
import {exercise} from "../logic/exercises.js";

export default function HowTo({id, onClose}) {
  const {name, cue} = exercise(id);
  return (
    <Dialog title={name} onClose={onClose} closable>
      <FormView id={id} />
      <p className="cue">{cue}</p>
    </Dialog>
  );
}
