import {keepTune, tellChange, undoTune} from "../logic/tune.js";
import {update} from "../store.js";

// What the weekly check changed. The changes are already in the plan, so "Keep" only puts the card away.
export default function TuneCard({entry}) {
  return (
    <section className="card tune" aria-labelledby="tune-title">
      <h2 id="tune-title">Your plan has changed this week</h2>
      <ul>
        {entry.changes.map(change => (
          <li key={`${change.kind}-${change.items[0].exerciseId}`} data-kind={change.kind}><b>{tellChange(change)}</b><p>{change.why}</p></li>
        ))}
      </ul>
      <div className="actions">
        <button type="button" className="primary" onClick={() => update(now => keepTune(now, entry.date))}>Keep changes</button>
        <button type="button" onClick={() => update(now => undoTune(now, entry.date))}>Undo</button>
      </div>
    </section>
  );
}
