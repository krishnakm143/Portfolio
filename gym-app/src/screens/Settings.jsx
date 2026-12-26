import {useState} from "react";
import Dialog from "../ui/Dialog.jsx";
import Field from "../ui/Field.jsx";
import Setup from "./Setup.jsx";
import {download, makeBackup, readBackup, restoreBackup} from "../backup.js";
import {targets} from "../logic/nutrition.js";
import {GOALS, showDay, showNumber} from "../format.js";
import {clearPhotos} from "../photos.js";
import {EMPTY, update} from "../store.js";
import {stopTimer} from "../timer.js";

export default function Settings({state, today}) {
  const {profile, settings, calories} = state;
  const kg = state.weights.at(-1)?.kg ?? profile.startKg;
  const [editing, setEditing] = useState(false);
  const [code, setCode] = useState(settings.accessCode);
  const [codeError, setCodeError] = useState(null);
  const [said, setSaid] = useState(null);
  const [error, setError] = useState(null);
  const [backup, setBackup] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [busy, setBusy] = useState(false);

  if (editing) return <Setup today={today} initial={{...profile, startKg: kg}} onDone={() => setEditing(false)} />;

  const say = text => {
    setSaid(text);
    setError(null);
  };
  const fail = text => {
    setSaid(null);
    setError(text);
  };

  async function save() {
    setBusy(true);
    try {
      download(await makeBackup(today), `agla-rep-${today}.json`);
      say("Backup file ban gayi. Ise Drive ya kisi safe jagah rakho.");
    } catch {
      fail("Backup nahi ban paya. Phone mein jagah dekho aur phir try karo.");
    }
    setBusy(false);
  }

  async function choose(event) {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    const read = await readBackup(file);
    if (read.ok) setBackup(read);
    else fail(read.error);
  }

  async function restore() {
    setBusy(true);
    try {
      await restoreBackup(backup);
      stopTimer();
      say("Backup wapas aa gaya.");
    } catch {
      fail("Backup wapas nahi aaya. Tumhare workout, weight aur khane ka data waisa hi hai.");
    }
    setBackup(null);
    setBusy(false);
  }

  function saveCode(event) {
    event.preventDefault();
    const text = code.trim();
    if (text && !/^[!-~]{8,}$/.test(text)) return setCodeError("Poora code waise hi likho jaise mila tha, bina space ke.");
    setCodeError(null);
    update(now => ({...now, settings: {...now.settings, accessCode: text}}));
    say(text ? "Access code save ho gaya." : "Access code hat gaya.");
  }

  function setDoctor(event) {
    const doctorOk = event.target.checked;
    update(now => {
      const next = {...now.profile, doctorOk};
      const {kcal} = targets(next, kg);
      return {...now, profile: next, calories: {...now.calories, kcal, setOn: today}};
    });
  }

  return (
    <>
      <header className="top"><h1>Settings</h1></header>
      <p role="status">{said}</p>
      {error && <p className="error" role="alert">{error}</p>}

      <section>
        <h2>Goal aur plan</h2>
        <p>{GOALS[profile.goal]}, hafte mein {profile.daysPerWeek} din, roz {showNumber(calories.kcal)} kcal.</p>
        <button type="button" onClick={() => setEditing(true)}>Goal ya plan badlo</button>
        {profile.condition && (
          <label className="check"><input type="checkbox" checked={profile.doctorOk} onChange={setDoctor} /> Doctor ne workout aur diet ke liye haan bola hai</label>
        )}
      </section>

      {profile.age >= 18 && (
        <section>
          <h2>AI photo check</h2>
          <form className="inline" onSubmit={saveCode} noValidate>
            <Field label="Access code" value={code} error={codeError} autoCapitalize="none" spellCheck={false} onChange={event => setCode(event.target.value)} />
            <button>Code save karo</button>
          </form>
          {settings.consentOn && (
            <p>Photo bhejne ki permission {showDay(settings.consentOn)} ko di thi. <button type="button" className="link" onClick={() => { update(now => ({...now, settings: {...now.settings, consentOn: null}})); say("Permission wapas le li. Agli baar pehle poochenge."); }}>Permission wapas lo</button></p>
          )}
        </section>
      )}

      <section>
        <h2>Backup</h2>
        <p>Sab data sirf isi phone mein hai. Phone badalne ya browser ka data saaf karne se pehle backup lo. File mein photos bhi hoti hain.</p>
        <div className="actions">
          <button type="button" className="primary" disabled={busy} onClick={save}>{busy ? "Ban raha hai" : "Backup lo"}</button>
          <label className="button">Backup wapas lao<input type="file" accept="application/json,.json" className="hidden" onChange={choose} /></label>
        </div>
      </section>

      <section>
        <h2>Data hatao</h2>
        <div className="actions">
          {state.checkins.length > 0 && <button type="button" className="danger" onClick={() => setDialog("photos")}>Saari photos hatao</button>}
          <button type="button" className="danger" onClick={() => setDialog("all")}>Sab kuch hatao</button>
        </div>
      </section>

      <p className="hint">Ye app general fitness ke liye hai, doctor ki salah ki jagah nahi. Dard, chakkar ya seene mein takleef ho to turant ruko aur doctor ko dikhao.</p>

      {backup && (
        <Dialog title="Backup wapas laayein?" onClose={() => setBackup(null)}>
          <p>Backup mein {backup.state.sessions.length} workout, {backup.state.weights.length} weight aur {backup.photos.length} photos hain. Is phone ka abhi wala data iski jagah hat jayega.</p>
          <div className="actions">
            <button type="button" className="primary" disabled={busy} onClick={restore}>Backup wapas lao</button>
            <button type="button" onClick={() => setBackup(null)}>Rehne do</button>
          </div>
        </Dialog>
      )}
      {dialog && (
        <Dialog title={dialog === "all" ? "Sab kuch hatayein?" : "Saari photos hatayein?"} onClose={() => setDialog(null)}>
          <p>{dialog === "all" ? "Workout, weight, khana, photos aur settings sab hat jayenge. Backup nahi hai to wapas nahi aayega." : `${state.checkins.length} check-in ki photos aur AI ke jawab hat jayenge. Workout aur weight rahega.`}</p>
          <div className="actions">
            <button type="button" className="danger" onClick={async () => {
              const all = dialog === "all";
              setDialog(null);
              try {
                await clearPhotos();
              } catch {
                return fail("Photos nahi hati. Phir try karo.");
              }
              if (all) stopTimer();
              update(now => all ? EMPTY : {...now, checkins: []});
              if (all) location.hash = "";
              else say("Photos hat gayi.");
            }}>{dialog === "all" ? "Haan, sab hatao" : "Haan, photos hatao"}</button>
            <button type="button" onClick={() => setDialog(null)}>Rehne do</button>
          </div>
        </Dialog>
      )}
    </>
  );
}
