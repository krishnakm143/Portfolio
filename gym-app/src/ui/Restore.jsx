import {useState} from "react";
import Dialog from "./Dialog.jsx";
import {readBackup, restoreBackup} from "../backup.js";
import {stopTimer} from "../timer.js";

// Picks a backup file, asks once, and puts it back.
export default function Restore({className = "button", onDone}) {
  const [backup, setBackup] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function choose(event) {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    const read = await readBackup(file);
    setError(read.ok ? null : read.error);
    if (read.ok) setBackup(read);
  }

  async function restore() {
    setBusy(true);
    try {
      await restoreBackup(backup);
      stopTimer();
      onDone?.();
    } catch {
      setError("The backup was not restored. Your workouts, weight and food have not changed.");
    }
    setBackup(null);
    setBusy(false);
  }

  return (
    <>
      <label className={className}>Restore backup<input type="file" accept="application/json,.json" className="hidden" onChange={choose} /></label>
      {error && <p className="error" role="alert">{error}</p>}
      {backup && (
        <Dialog title="Restore this backup?" onClose={() => setBackup(null)}>
          <p>The backup has {backup.state.sessions.length} workouts, {backup.state.weights.length} weights and {backup.photos.length} photos. It will replace the data on this phone.</p>
          <div className="actions">
            <button type="button" className="primary" disabled={busy} onClick={restore}>Restore backup</button>
            <button type="button" onClick={() => setBackup(null)}>No thanks</button>
          </div>
        </Dialog>
      )}
    </>
  );
}
