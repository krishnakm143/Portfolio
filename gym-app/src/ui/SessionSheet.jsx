import Dialog from "./Dialog.jsx";
import Facts from "./Facts.jsx";
import {FormThumb} from "./FormView.jsx";
import {exercise} from "../logic/exercises.js";
import {newRecords} from "../logic/records.js";
import {showFullDay, showTarget} from "../format.js";

// One past workout: its numbers and every set.
// "3 sets, 75 kg × 10" when every set was the same.
function showSets(kind, sets) {
  const shown = sets.map(set => showTarget(kind, set));
  return new Set(shown).size === 1 && shown.length > 1 ? `${shown.length} sets, ${shown[0]}` : shown.join(", ");
}

export default function SessionSheet({session, sessions, onClose}) {
  const records = newRecords(session, sessions.slice(0, sessions.indexOf(session))).map(({exerciseId}) => exerciseId);
  return (
    <Dialog title={session.dayName} onClose={onClose} closable>
      <p className="hint">{showFullDay(session.date)}</p>
      <Facts session={session} />
      <ul className="moves pick">
        {session.items.filter(item => item.sets.some(set => set.done)).map(item => {
          const {name, kind} = exercise(item.exerciseId);
          return (
            <li key={item.exerciseId} className="past-item">
              <FormThumb id={item.exerciseId} />
              <span><b>{name}</b><small>{showSets(kind, item.sets.filter(set => set.done))}</small></span>
              {records.includes(item.exerciseId) && <b className="tag">Record</b>}
            </li>
          );
        })}
      </ul>
    </Dialog>
  );
}
