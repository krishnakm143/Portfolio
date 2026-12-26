import {useState} from "react";
import Field from "../ui/Field.jsx";
import LineChart from "../ui/LineChart.jsx";
import {exercise} from "../logic/exercises.js";
import {eta, trend} from "../logic/goal.js";
import {bests, liftSeries} from "../logic/records.js";
import {streak} from "../logic/streak.js";
import {num} from "../logic/validate.js";
import {showDay, showLongDay, showNumber, showTarget, signed, UNITS} from "../format.js";
import {update} from "../store.js";

function WeightForm({state, today}) {
  const logged = state.weights.find(item => item.date === today);
  const [value, setValue] = useState("");
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);
  function save(event) {
    event.preventDefault();
    const kg = num(value);
    if (kg === null || kg < 30 || kg > 300) return setError("30 se 300 kg ke beech likho, jaise 72.5");
    setError(null);
    update(now => ({...now, weights: [...now.weights.filter(item => item.date !== today), {date: today, kg}].sort((a, b) => a.date < b.date ? -1 : 1)}));
    setValue("");
    setSaved(true);
  }
  return (
    <form className="inline" onSubmit={save} noValidate>
      <Field label="Aaj ka weight" unit="kg" inputMode="decimal" value={value} error={error}
        hint={logged ? `Aaj ${showNumber(logged.kg)} kg likha hai. Naya likhoge to badal jayega.` : "Subah, khaane se pehle naapo. Hafte mein 2 se 3 baar kaafi hai."}
        onChange={event => { setValue(event.target.value); setSaved(false); }} />
      <button>Weight likho</button>
      <span className="hidden" role="status">{saved ? "Weight save ho gaya" : ""}</span>
    </form>
  );
}

function Goal({state, today}) {
  const answer = eta(state, today);
  if (answer.done) return <p className="goal-line">Goal poora ho gaya. Naya goal Settings mein rakho.</p>;
  if (answer.problem) return <p className="goal-line">{answer.problem}</p>;
  return (
    <p className="goal-line">
      Goal andaazan <b>{showLongDay(answer.date)}</b>
      <small>{answer.basis === "trend" ? "Tumhari asli speed ke hisaab se" : "Plan ke hisaab se. Kuch hafte log karoge to asli speed se batayenge."}</small>
    </p>
  );
}

export default function Progress({state, today}) {
  const {points, kgPerWeek} = trend(state.weights, today);
  const {weeks, thisWeek} = streak(state.sessions, state.profile.daysPerWeek, today);
  const best = Object.entries(bests(state.sessions)).sort(([, a], [, b]) => b.date.localeCompare(a.date));
  const [picked, setPicked] = useState(null);
  const lift = best.some(([id]) => id === picked) ? picked : state.profile.liftGoal && best.some(([id]) => id === state.profile.liftGoal.exerciseId) ? state.profile.liftGoal.exerciseId : best[0]?.[0];
  const series = lift ? liftSeries(state.sessions, lift) : [];
  const goalLift = state.profile.liftGoal?.exerciseId === lift ? state.profile.liftGoal.target : null;

  return (
    <>
      <header className="top"><h1>Progress</h1></header>
      <Goal state={state} today={today} />
      <p>{weeks > 0 ? <><b>{weeks} hafte</b> se lagataar target poora. </> : null}Is hafte {thisWeek} / {state.profile.daysPerWeek} workout.</p>

      <section>
        <h2>Weight</h2>
        <WeightForm state={state} today={today} />
        {points.length > 1 ? (
          <>
            {kgPerWeek !== null && <p>Hafte mein <b>{signed(kgPerWeek)} kg</b> ki speed. Line 7 din ka average hai, dots roz ka weight.</p>}
            <LineChart title={`Weight ka graph, ${showDay(points[0].date)} se ${showDay(points.at(-1).date)}`} unit="kg"
              line={points.map(({date, kg}) => ({date, value: kg}))} dots={state.weights.map(({date, kg}) => ({date, value: kg}))} goal={state.profile.goalKg} />
          </>
        ) : <p className="hint">Do alag din weight likhoge to yahan graph banega.</p>}
      </section>

      <section>
        <h2>Strength records</h2>
        {best.length === 0 ? <p className="hint">Pehla workout poora karo, records yahan aayenge.</p> : (
          <>
            <ul className="moves pick">
              {best.map(([id, {value, unit, date}]) => (
                <li key={id}>
                  <button type="button" aria-current={id === lift ? "true" : undefined} onClick={() => setPicked(id)}>
                    <span>{exercise(id).name}<small>{showDay(date)}</small></span>
                    <b>{showNumber(value)} {UNITS[unit]}</b>
                  </button>
                </li>
              ))}
            </ul>
            <p className="hint">kg wale number ek rep ka andaaza hain, jo tumhare sets se nikala gaya hai.</p>
            {series.length > 1
              ? <><h3>{exercise(lift).name}</h3><LineChart key={lift} title={`${exercise(lift).name} ka graph`} unit={UNITS[best.find(([id]) => id === lift)[1].unit]} line={series} goal={goalLift} /></>
              : <p className="hint">{exercise(lift).name} do alag din karoge to graph banega.</p>}
          </>
        )}
      </section>

      {state.sessions.length > 0 && (
        <details className="fold">
          <summary>Purane workout ({state.sessions.length})</summary>
          {state.sessions.slice(-30).reverse().map(session => (
            <div key={session.id} className="past">
              <h3>{showDay(session.date)}, {session.dayName}</h3>
              <ul className="plain">
                {session.items.filter(item => item.sets.some(set => set.done)).map(item => (
                  <li key={item.exerciseId}>{exercise(item.exerciseId).name}: {item.sets.filter(set => set.done).map(set => showTarget(exercise(item.exerciseId).kind, set)).join(", ")}</li>
                ))}
              </ul>
            </div>
          ))}
        </details>
      )}
    </>
  );
}
