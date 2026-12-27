import {useEffect, useState} from "react";
import Camera from "../ui/Camera.jsx";
import Dialog from "../ui/Dialog.jsx";
import Field from "../ui/Field.jsx";
import Top from "../ui/Top.jsx";
import {runPhotoCheck} from "../api.js";
import {nextCheckinIn} from "../logic/checkin.js";
import {exercise} from "../logic/exercises.js";
import {addSets} from "../logic/plan.js";
import {MUSCLES, POSES, showDay} from "../format.js";
import {deletePhotos, savePhotos, usePhoto} from "../photos.js";
import {newId, update} from "../store.js";

const ORDER = ["front", "side", "back"];
const CHANGE = {up: ["↑", "Bigger"], down: ["↓", "Smaller"], same: ["=", "Same"], unclear: ["?", "Not clear"]};

function changeCheckin(id, change) {
  update(now => ({...now, checkins: now.checkins.map(item => item.id === id ? {...item, ...change} : item)}));
}

function Suggestion({state, checkin}) {
  const {muscle, sets, why} = checkin.result.suggestion;
  const muscleName = MUSCLES[muscle].toLowerCase();
  const {plan, changed} = addSets(state.plan, muscle, sets);
  if (checkin.applied) return <p className="note">Extra sets for {muscleName} added to your plan.</p>;
  if (checkin.declined) return null;
  if (changed.length === 0) return null;
  return (
    <div className="suggest">
      <h3>Next week: {sets} extra set{sets > 1 && "s"} for {muscleName}</h3>
      <p>{why} They will be added to {changed.map(id => exercise(id).name).join(" and ")}.</p>
      <div className="actions">
        <button type="button" className="primary" onClick={() => { update(now => ({...now, plan})); changeCheckin(checkin.id, {applied: true}); }}>Add to plan</button>
        <button type="button" onClick={() => changeCheckin(checkin.id, {declined: true})}>No thanks</button>
      </div>
    </div>
  );
}

function Result({state, checkin, onRetake}) {
  const {status, message, areas, tip} = checkin.result;
  return (
    <div className="result">
      <p className="lead">{message}</p>
      {status === "ok" && (
        <ul className="areas">
          {areas.map(({area, change, note}) => (
            <li key={area} data-change={change}>
              <b>{MUSCLES[area]}</b>
              <span><i aria-hidden="true">{CHANGE[change][0]}</i> {CHANGE[change][1]}</span>
              <p>{note}</p>
            </li>
          ))}
        </ul>
      )}
      {status === "ok" && checkin.result.suggestion && <Suggestion state={state} checkin={checkin} />}
      {tip && <p>{tip}</p>}
      {status === "retake" && <div className="actions"><button type="button" className="primary" onClick={onRetake}>Take photos again</button></div>}
      <p className="hint">The AI makes a guess from your photos. It is not a measurement or medical advice.</p>
    </div>
  );
}

function Consent({state, onYes, onClose, today}) {
  const [code, setCode] = useState(state.settings.accessCode);
  const [error, setError] = useState(null);
  function save(event) {
    event.preventDefault();
    // A request header takes only plain characters.
    if (!/^[!-~]{8,}$/.test(code.trim())) return setError("Type the full code exactly as you got it, without spaces.");
    update(now => ({...now, settings: {...now.settings, accessCode: code.trim(), consentOn: now.settings.consentOn ?? today}}));
    onYes();
  }
  return (
    <Dialog title="Send photos to the AI?" onClose={onClose}>
      <ul className="plain">
        <li>The photos from this check-in and 1 to 3 older ones, your weight change and your lifts will be sent to the AI.</li>
        <li>The AI service belongs to a company called Anthropic. It may keep the data for up to 30 days.</li>
        <li>Our server does not save photos. Your photos stay on this phone.</li>
        <li>Your name and phone number are not sent.</li>
      </ul>
      <form onSubmit={save} noValidate>
        <Field label="Access code" value={code} error={error} autoCapitalize="none" spellCheck={false} onChange={event => setCode(event.target.value)} />
        <div className="actions">
          <button className="primary">Yes, send photos</button>
          <button type="button" onClick={onClose}>No, just save them</button>
        </div>
      </form>
    </Dialog>
  );
}

function Shot({checkin, pose}) {
  const url = usePhoto(checkin.id, pose);
  return (
    <figure>
      {url ? <img src={url} alt={`${POSES[pose]}, ${showDay(checkin.date)}`} /> : <div className="empty-shot">No photo</div>}
      <figcaption>{showDay(checkin.date)}</figcaption>
    </figure>
  );
}

function Compare({checkins}) {
  const [pose, setPose] = useState("front");
  const [leftId, setLeftId] = useState(checkins[0].id);
  const [rightId, setRightId] = useState(checkins.at(-1).id);
  const find = (id, fallback) => checkins.find(item => item.id === id) ?? fallback;
  const left = find(leftId, checkins[0]);
  const right = find(rightId, checkins.at(-1));
  const select = (label, value, onChange) => (
    <label className="select">{label}
      <select value={value} onChange={event => onChange(event.target.value)}>
        {checkins.map(item => <option key={item.id} value={item.id}>{showDay(item.date)}</option>)}
      </select>
    </label>
  );
  return (
    <section className="card">
      <h2>Before and now</h2>
      <div className="camera-row" role="group" aria-label="Pose">
        {ORDER.map(item => <button key={item} type="button" aria-pressed={pose === item} onClick={() => setPose(item)}>{POSES[item]}</button>)}
      </div>
      <div className="pair">{select("Before", left.id, setLeftId)}{select("Now", right.id, setRightId)}</div>
      <div className="compare"><Shot checkin={left} pose={pose} /><Shot checkin={right} pose={pose} /></div>
    </section>
  );
}

export default function Photos({state, today}) {
  const {checkins, profile, settings} = state;
  const [taking, setTaking] = useState(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState(null);
  const [error, setError] = useState(null);
  const last = checkins.at(-1) ?? null;
  const wait = nextCheckinIn(checkins, today);
  const adult = profile.age >= 18;
  const comparable = checkins.length > 1;

  // The braces matter: newer browsers return a promise here, and React would take it for a cleanup function.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [taking?.step]);

  async function check(id) {
    setBusy(true);
    await runPhotoCheck(id);
    setBusy(false);
  }

  async function keep(photos) {
    const id = newId();
    // Photos taken again on the same day replace that day's check-in.
    const old = last?.date === today ? last : null;
    const poses = ORDER.filter(pose => photos[pose]);
    try {
      await savePhotos(id, photos);
    } catch {
      setError("The photo was not saved. Free up space on your phone and try again.");
      setTaking(null);
      return;
    }
    update(now => ({
      ...now,
      checkins: [...now.checkins.filter(item => item.id !== old?.id), {id, date: today, poses, result: null, resultError: null, applied: false}]
    }));
    if (old) deletePhotos(old.id).catch(() => {});
    setTaking(null);
    if (!adult || checkins.filter(item => item.id !== old?.id).length === 0) return;
    if (settings.consentOn && settings.accessCode) check(id);
    else setAsking(true);
  }

  function next(photo) {
    const photos = photo ? {...taking.photos, [ORDER[taking.step]]: photo} : taking.photos;
    if (taking.step === ORDER.length - 1) keep(photos);
    else setTaking({step: taking.step + 1, photos});
  }

  const start = () => {
    setError(null);
    setTaking({step: 0, photos: {}});
  };

  if (taking) {
    const pose = ORDER[taking.step];
    const lastId = checkins.findLast(item => item.date !== today && item.poses.includes(pose))?.id;
    return <Camera key={pose} pose={pose} lastId={lastId} onPhoto={next} onSkip={() => next(null)} onClose={() => setTaking(null)} />;
  }

  return (
    <>
      <Top title="Photo check-in" />
      {error && <p className="error" role="alert">{error}</p>}
      {!last && (
        <>
          <div className="poses">{ORDER.map(pose => <figure key={pose}><img src={`/moves/pose-${pose}.webp`} alt="" width="400" height="400" /><figcaption>{POSES[pose]}</figcaption></figure>)}</div>
          <p className="lead">Take a front, side and back photo once a week. The mirror looks the same every day, but photos show the change.</p>
          <p>Your first photo is the starting point. From next week you can compare{adult ? " and the AI will tell you what changed" : ""}.</p>
        </>
      )}
      {wait === 0
        ? <div className="actions"><button type="button" className="primary" onClick={start}>{last ? "Take this week's photos" : "Take your first photos"}</button></div>
        : <p className="lead">Next check-in {wait === 1 ? "tomorrow" : `in ${wait} days`}. {last.date === today && <button type="button" className="link" onClick={start}>Take today's photos again</button>}</p>}

      {last && (
        <section className="card" aria-live="polite" aria-busy={busy}>
          <h2>Check-in on {showDay(last.date)}</h2>
          {busy && <p className="working">The AI is comparing your photos. This can take up to a minute.</p>}
          {!busy && last.result && <Result state={state} checkin={last} onRetake={start} />}
          {!busy && !last.result && !comparable && <p>Your first photos are saved. Next week we will compare with these.</p>}
          {!busy && !last.result && comparable && adult && (
            <>
              {last.resultError && <p className="error" role="alert">{last.resultError}</p>}
              <div className="actions">
                <button type="button" className="primary" onClick={() => settings.consentOn && settings.accessCode && !last.resultError ? check(last.id) : setAsking(true)}>{last.resultError ? "Check again" : "Check with AI"}</button>
              </div>
            </>
          )}
          {!adult && <p className="note">The AI photo check is only for people over 18. You can compare your photos yourself below.</p>}
        </section>
      )}
      {comparable && <Compare checkins={checkins} />}
      {last && (
        <details className="card fold">
          <summary>Older check-ins</summary>
          <ul className="moves">
            {[...checkins].reverse().map(item => (
              <li key={item.id}>
                <span>{showDay(item.date)}{item.result?.status === "ok" && <small>{item.result.message}</small>}</span>
                <button type="button" className="link" onClick={() => setRemoving(item)}>Delete<span className="hidden"> {showDay(item.date)}</span></button>
              </li>
            ))}
          </ul>
        </details>
      )}
      {asking && last && <Consent state={state} today={today} onClose={() => setAsking(false)} onYes={() => { setAsking(false); check(last.id); }} />}
      {removing && (
        <Dialog title={`Delete the photos from ${showDay(removing.date)}?`} onClose={() => setRemoving(null)}>
          <p>The photos and the AI's answer from this day will be deleted from your phone. You cannot get them back.</p>
          <div className="actions">
            <button type="button" className="danger" onClick={() => {
              deletePhotos(removing.id).catch(() => {});
              update(now => ({...now, checkins: now.checkins.filter(item => item.id !== removing.id)}));
              setRemoving(null);
            }}>Delete photos</button>
            <button type="button" onClick={() => setRemoving(null)}>No thanks</button>
          </div>
        </Dialog>
      )}
    </>
  );
}
