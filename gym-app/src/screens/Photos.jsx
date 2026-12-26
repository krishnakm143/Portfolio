import {useEffect, useState} from "react";
import Camera from "../ui/Camera.jsx";
import Dialog from "../ui/Dialog.jsx";
import Field from "../ui/Field.jsx";
import {runPhotoCheck} from "../api.js";
import {nextCheckinIn} from "../logic/checkin.js";
import {exercise} from "../logic/exercises.js";
import {addSets} from "../logic/plan.js";
import {MUSCLES, POSES, showDay} from "../format.js";
import {deletePhotos, savePhotos, usePhoto} from "../photos.js";
import {newId, update} from "../store.js";

const ORDER = ["front", "side", "back"];
const CHANGE = {up: ["↑", "Badha"], down: ["↓", "Kam hua"], same: ["=", "Same"], unclear: ["?", "Clear nahi"]};

function changeCheckin(id, change) {
  update(now => ({...now, checkins: now.checkins.map(item => item.id === id ? {...item, ...change} : item)}));
}

function Suggestion({state, checkin}) {
  const {muscle, sets, why} = checkin.result.suggestion;
  const {plan, changed} = addSets(state.plan, muscle, sets);
  if (checkin.applied) return <p className="note">{MUSCLES[muscle]} ke extra sets plan mein jud gaye.</p>;
  if (checkin.declined) return null;
  if (changed.length === 0) return null;
  return (
    <div className="suggest">
      <h3>Agle hafte: {MUSCLES[muscle]} ke {sets} set{sets > 1 && "s"} extra</h3>
      <p>{why} Ye {changed.map(id => exercise(id).name).join(" aur ")} mein judenge.</p>
      <div className="actions">
        <button type="button" className="primary" onClick={() => { update(now => ({...now, plan})); changeCheckin(checkin.id, {applied: true}); }}>Plan mein jodo</button>
        <button type="button" onClick={() => changeCheckin(checkin.id, {declined: true})}>Rehne do</button>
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
      {status === "retake" && <div className="actions"><button type="button" className="primary" onClick={onRetake}>Photo dobara lo</button></div>}
      <p className="hint">AI photo dekhkar andaaza lagata hai. Ye naap ya doctor ki salah nahi hai.</p>
    </div>
  );
}

function Consent({state, onYes, onClose, today}) {
  const [code, setCode] = useState(state.settings.accessCode);
  const [error, setError] = useState(null);
  function save(event) {
    event.preventDefault();
    // A request header takes only plain characters.
    if (!/^[!-~]{8,}$/.test(code.trim())) return setError("Poora code waise hi likho jaise mila tha, bina space ke.");
    update(now => ({...now, settings: {...now.settings, accessCode: code.trim(), consentOn: now.settings.consentOn ?? today}}));
    onYes();
  }
  return (
    <Dialog title="AI ko photo bhejein?" onClose={onClose}>
      <ul className="plain">
        <li>Is check-in ki aur purani 1 se 3 check-in ki photos, weight ka badlav aur lifts AI ko jayengi.</li>
        <li>AI service Anthropic company ki hai. Wo data 30 din tak rakh sakti hai.</li>
        <li>Humara server photo save nahi karta. Tumhari photos isi phone mein rehti hain.</li>
        <li>Naam ya phone number nahi bheja jata.</li>
      </ul>
      <form onSubmit={save} noValidate>
        <Field label="Access code" value={code} error={error} autoCapitalize="none" spellCheck={false} onChange={event => setCode(event.target.value)} />
        <div className="actions">
          <button className="primary">Haan, photos bhejo</button>
          <button type="button" onClick={onClose}>Nahi, sirf save rakho</button>
        </div>
      </form>
    </Dialog>
  );
}

function Shot({checkin, pose}) {
  const url = usePhoto(checkin.id, pose);
  return (
    <figure>
      {url ? <img src={url} alt={`${POSES[pose]}, ${showDay(checkin.date)}`} /> : <div className="empty-shot">Photo nahi hai</div>}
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
    <section>
      <h2>Pehle aur ab</h2>
      <div className="camera-row" role="group" aria-label="Pose">
        {ORDER.map(item => <button key={item} type="button" aria-pressed={pose === item} onClick={() => setPose(item)}>{POSES[item]}</button>)}
      </div>
      <div className="pair">{select("Pehle", left.id, setLeftId)}{select("Ab", right.id, setRightId)}</div>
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
      setError("Photo save nahi hui. Phone mein jagah khaali karke phir se try karo.");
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
      <header className="top"><h1>Photo check-in</h1></header>
      {error && <p className="error" role="alert">{error}</p>}
      {!last && (
        <>
          <p className="lead">Hafte mein ek baar front, side aur back photo lo. Sheesha roz same lagta hai, photo farak dikhati hai.</p>
          <p>Pehli photo se shuruaat hogi. Agle hafte se compare hoga{adult ? " aur AI batayega kya badla" : ""}.</p>
        </>
      )}
      {wait === 0
        ? <div className="actions"><button type="button" className="primary" onClick={start}>{last ? "Is hafte ki photo lo" : "Pehli photo lo"}</button></div>
        : <p className="lead">Agla check-in {wait === 1 ? "kal" : `${wait} din mein`}. {last.date === today && <button type="button" className="link" onClick={start}>Aaj ki photo dobara lo</button>}</p>}

      {last && (
        <section aria-live="polite" aria-busy={busy}>
          <h2>{showDay(last.date)} ka check-in</h2>
          {busy && <p className="working">AI photos compare kar raha hai. Ek minute tak lag sakta hai.</p>}
          {!busy && last.result && <Result state={state} checkin={last} onRetake={start} />}
          {!busy && !last.result && !comparable && <p>Pehli photo save ho gayi. Agle hafte isi se compare karenge.</p>}
          {!busy && !last.result && comparable && adult && (
            <>
              {last.resultError && <p className="error" role="alert">{last.resultError}</p>}
              <div className="actions">
                <button type="button" className="primary" onClick={() => settings.consentOn && settings.accessCode && !last.resultError ? check(last.id) : setAsking(true)}>{last.resultError ? "Phir se check karo" : "AI se check karo"}</button>
              </div>
            </>
          )}
          {!adult && <p className="note">AI photo check sirf 18 saal se upar ke liye hai. Neeche apni photos khud compare kar sakte ho.</p>}
        </section>
      )}
      {comparable && <Compare checkins={checkins} />}
      {last && (
        <details className="fold">
          <summary>Purane check-in</summary>
          <ul className="moves">
            {[...checkins].reverse().map(item => (
              <li key={item.id}>
                <span>{showDay(item.date)}{item.result?.status === "ok" && <small>{item.result.message}</small>}</span>
                <button type="button" className="link" onClick={() => setRemoving(item)}>Hatao<span className="hidden"> {showDay(item.date)}</span></button>
              </li>
            ))}
          </ul>
        </details>
      )}
      {asking && last && <Consent state={state} today={today} onClose={() => setAsking(false)} onYes={() => { setAsking(false); check(last.id); }} />}
      {removing && (
        <Dialog title={`${showDay(removing.date)} ki photos hatayein?`} onClose={() => setRemoving(null)}>
          <p>Is din ki photos aur AI ka jawab phone se hat jayega. Wapas nahi aayega.</p>
          <div className="actions">
            <button type="button" className="danger" onClick={() => {
              deletePhotos(removing.id).catch(() => {});
              update(now => ({...now, checkins: now.checkins.filter(item => item.id !== removing.id)}));
              setRemoving(null);
            }}>Photos hatao</button>
            <button type="button" onClick={() => setRemoving(null)}>Rehne do</button>
          </div>
        </Dialog>
      )}
    </>
  );
}
