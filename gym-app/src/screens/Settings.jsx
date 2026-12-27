import {useState} from "react";
import Dialog from "../ui/Dialog.jsx";
import Field, {Choice} from "../ui/Field.jsx";
import InstallCard from "../ui/InstallCard.jsx";
import Restore from "../ui/Restore.jsx";
import Top from "../ui/Top.jsx";
import Setup from "./Setup.jsx";
import {download, makeBackup} from "../backup.js";
import {isIPhone} from "../install.js";
import {figureOf, FIGURES} from "../logic/figure.js";
import {targets} from "../logic/nutrition.js";
import {nextCheckOn} from "../logic/tune.js";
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
      download(await makeBackup(today), `next-rep-${today}.json`);
      say("Backup file created. Keep it in Drive or another safe place.");
    } catch {
      fail("The backup was not created. Check the space on your phone and try again.");
    }
    setBusy(false);
  }

  function saveCode(event) {
    event.preventDefault();
    const text = code.trim();
    if (text && !/^[!-~]{8,}$/.test(text)) return setCodeError("Type the full code exactly as you got it, without spaces.");
    setCodeError(null);
    update(now => ({...now, settings: {...now.settings, accessCode: text}}));
    say(text ? "Access code saved." : "Access code removed.");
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
      <Top title="Settings" back={{href: "#/today", label: "Back to Today"}} />
      <p className="said" role="status">{said}</p>
      {error && <p className="error" role="alert">{error}</p>}

      <section className="card">
        <h2>Goal and plan</h2>
        <p>{GOALS[profile.goal]}, {profile.daysPerWeek} days a week, {showNumber(calories.kcal)} kcal a day.</p>
        <button type="button" onClick={() => setEditing(true)}>Change goal or plan</button>
        {profile.condition && (
          <label className="check"><input type="checkbox" checked={profile.doctorOk} onChange={setDoctor} /> My doctor said yes to exercise and diet</label>
        )}
      </section>

      <section className="card">
        <h2>Weekly plan check</h2>
        <p>Every week the app reads your workouts and improves your plan: a set more where you are strong, a set less where it is too much, a new exercise where you are stuck. You can undo every change.</p>
        <label className="check switch"><input type="checkbox" role="switch" checked={state.tuning.on} onChange={event => { const on = event.target.checked; update(now => ({...now, tuning: {...now.tuning, on}})); }} /> Improve my plan every week</label>
        {state.tuning.on && <p className="hint">Next check: {nextCheckOn(state) <= today ? "after your next workouts" : showDay(nextCheckOn(state))}</p>}
      </section>

      <section className="card">
        <h2>Form guide</h2>
        <Choice legend="Who shows you the exercises" columns={2} value={figureOf(state)} onChange={figure => update(now => ({...now, settings: {...now.settings, figure}}))}
          options={Object.entries(FIGURES).map(([value, label]) => ({value, label, image: "pose-front", figure: value}))} />
      </section>

      {profile.age >= 18 && (
        <section className="card">
          <h2>AI photo check</h2>
          <form className="inline" onSubmit={saveCode} noValidate>
            <Field label="Access code" value={code} error={codeError} autoCapitalize="none" spellCheck={false} onChange={event => setCode(event.target.value)} />
            <button>Save code</button>
          </form>
          {settings.consentOn && (
            <p>You gave permission to send photos on {showDay(settings.consentOn)}. <button type="button" className="link" onClick={() => { update(now => ({...now, settings: {...now.settings, consentOn: null}})); say("Permission removed. We will ask before the next check."); }}>Remove permission</button></p>
          )}
        </section>
      )}

      {isIPhone() && (
        <section className="card">
          <h2>Sound</h2>
          <p>The beeps of the timer follow the silent switch of your iPhone. Turn silent mode off to hear them.</p>
        </section>
      )}

      <section className="card">
        <h2>Backup</h2>
        <p>All your data is only on this phone. Take a backup before you change phones or clear your browser data. The file includes your photos, but not your access code.</p>
        <div className="actions">
          <button type="button" className="primary" disabled={busy} onClick={save}>{busy ? "Creating" : "Create backup"}</button>
          <Restore onDone={() => say("Backup restored.")} />
        </div>
      </section>

      <InstallCard always />

      <section className="card">
        <h2>Delete data</h2>
        <div className="actions">
          {state.checkins.length > 0 && <button type="button" className="danger" onClick={() => setDialog("photos")}>Delete all photos</button>}
          <button type="button" className="danger" onClick={() => setDialog("all")}>Delete everything</button>
        </div>
      </section>

      <p className="hint">This app is for general fitness and does not replace a doctor. If you feel pain, dizziness or discomfort in your chest, stop at once and see a doctor.</p>

      {dialog && (
        <Dialog title={dialog === "all" ? "Delete everything?" : "Delete all photos?"} onClose={() => setDialog(null)}>
          <p>{dialog === "all" ? "Your workouts, weight, food, photos and settings will all be deleted. Without a backup you cannot get them back." : `Photos and AI answers from ${state.checkins.length} ${state.checkins.length === 1 ? "check-in" : "check-ins"} will be deleted. Your workouts and weight will stay.`}</p>
          <div className="actions">
            <button type="button" className="danger" onClick={async () => {
              const all = dialog === "all";
              setDialog(null);
              try {
                await clearPhotos();
              } catch {
                return fail("The photos were not deleted. Try again.");
              }
              if (all) stopTimer();
              update(now => all ? EMPTY : {...now, checkins: []});
              if (all) location.hash = "";
              else say("Photos deleted.");
            }}>{dialog === "all" ? "Yes, delete everything" : "Yes, delete photos"}</button>
            <button type="button" onClick={() => setDialog(null)}>No thanks</button>
          </div>
        </Dialog>
      )}
    </>
  );
}
