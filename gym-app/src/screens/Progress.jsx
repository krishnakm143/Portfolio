import {useRef, useState} from "react";
import Field from "../ui/Field.jsx";
import {BodyMap, FormThumb} from "../ui/FormView.jsx";
import GoalPath from "../ui/GoalPath.jsx";
import LineChart from "../ui/LineChart.jsx";
import {exercise} from "../logic/exercises.js";
import {eta, goalPath, trend} from "../logic/goal.js";
import {bests, liftSeries} from "../logic/records.js";
import {levelsOf, weekLoad} from "../logic/muscles.js";
import {streak} from "../logic/streak.js";
import {nextCheckOn, tellChange, undoTune} from "../logic/tune.js";
import {num} from "../logic/validate.js";
import {showDay, showLongDay, showNumber, showTarget, signed, UNITS, WORKING} from "../format.js";
import {still} from "../ui/morph.js";
import {update} from "../store.js";

function WeightForm({state, today}) {
  const logged = state.weights.find(item => item.date === today);
  const [value, setValue] = useState("");
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);
  function save(event) {
    event.preventDefault();
    const kg = num(value);
    if (kg === null || kg < 30 || kg > 300) return setError("Enter 30 to 300 kg, for example 72.5");
    setError(null);
    update(now => ({...now, weights: [...now.weights.filter(item => item.date !== today), {date: today, kg}].sort((a, b) => a.date < b.date ? -1 : 1)}));
    setValue("");
    setSaved(true);
  }
  return (
    <form className="inline" onSubmit={save} noValidate>
      <Field label="Weight today" unit="kg" inputMode="decimal" value={value} error={error}
        hint={logged ? `You logged ${showNumber(logged.kg)} kg today. A new entry will replace it.` : "Weigh yourself in the morning before you eat. 2 or 3 times a week is enough."}
        onChange={event => { setValue(event.target.value); setSaved(false); }} />
      <button>Log weight</button>
      <span className="hidden" role="status">{saved ? "Weight saved" : ""}</span>
    </form>
  );
}

function Goal({state, today}) {
  const answer = eta(state, today);
  if (answer.done) return <p className="goal-line">You reached your goal. Set a new one in Settings.</p>;
  if (answer.problem) return <p className="goal-line">{answer.problem}</p>;
  const path = goalPath(state);
  return (
    <div className="goal-line">
      <p>Goal expected around <b>{showLongDay(answer.date)}</b></p>
      {path && <GoalPath {...path} />}
      <small>{answer.basis === "trend" ? "Based on your real speed" : "Based on your plan. After a few weeks of logging we will use your real speed."}</small>
    </div>
  );
}

const GOOD_WEEK = 10;
const FEW = 6;

function Week({state, today}) {
  const load = weekLoad(state.sessions, today);
  const list = Object.keys(WORKING).map(muscle => ({muscle, sets: load[muscle] ?? 0})).sort((a, b) => b.sets - a.sets);
  const trained = list.filter(({sets}) => sets > 0);
  return (
    <section className="muscles">
      <h2>Muscles in the last 7 days</h2>
      <div className="muscle-map">
        <BodyMap levels={levelsOf(load, GOOD_WEEK)} label={trained.length ? `Trained: ${trained.map(({muscle}) => WORKING[muscle]).join(", ")}` : "No muscle trained yet"} />
        <ul>
          {list.map(({muscle, sets}) => (
            <li key={muscle} data-none={sets === 0 || undefined}><span>{WORKING[muscle]}</span><b>{showNumber(sets)}</b><i><i style={{transform: `scaleX(${Math.min(1, sets / GOOD_WEEK)})`}} /></i></li>
          ))}
        </ul>
      </div>
      <p className="hint">Numbers are sets. A helper muscle counts half. About {GOOD_WEEK} sets a week is a good goal for each muscle.</p>
    </section>
  );
}

function Checks({state, today}) {
  const {on, log} = state.tuning;
  const next = nextCheckOn(state);
  return (
    <section>
      <h2>Weekly plan check</h2>
      <p>{!on ? "Turned off. You can turn it on in Settings." : next <= today ? "The app will check your plan after your next workouts." : <>Next check on <b>{showDay(next)}</b>. The app reads your workouts and improves your plan.</>}</p>
      {log.length > 0 && (
        <ul className="checks">
          {log.slice(-6).reverse().map((entry, index) => (
            <li key={entry.date}>
              <b>{showDay(entry.date)}</b>
              {entry.changes.length === 0 ? <p>Your plan is working. Nothing changed.</p> : entry.changes.map(change => <p key={`${change.kind}-${change.items[0].exerciseId}`}>{entry.undone ? <s>{tellChange(change)}</s> : tellChange(change)}<small>{change.why}</small></p>)}
              {entry.undone && <small>You undid this.</small>}
              {index === 0 && entry.changes.length > 0 && !entry.undone && <button type="button" className="link" onClick={() => update(now => undoTune(now, entry.date))}>Undo these changes</button>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function Progress({state, today}) {
  const {points, kgPerWeek} = trend(state.weights, today);
  const {weeks, thisWeek} = streak(state.sessions, state.profile.daysPerWeek, today);
  const best = Object.entries(bests(state.sessions)).sort(([, a], [, b]) => b.date.localeCompare(a.date));
  const [picked, setPicked] = useState(null);
  const [all, setAll] = useState(false);
  const chart = useRef(null);
  const lift = best.some(([id]) => id === picked) ? picked : state.profile.liftGoal && best.some(([id]) => id === state.profile.liftGoal.exerciseId) ? state.profile.liftGoal.exerciseId : best[0]?.[0];
  const series = lift ? liftSeries(state.sessions, lift) : [];
  const goalLift = state.profile.liftGoal?.exerciseId === lift ? state.profile.liftGoal.target : null;

  // The chart stands above the list, so it comes into view when an exercise is picked.
  function show(id) {
    setPicked(id);
    chart.current?.scrollIntoView?.({block: "center", behavior: still() ? "auto" : "smooth"});
  }

  return (
    <>
      <header className="top"><h1>Progress</h1></header>
      <Goal state={state} today={today} />
      <p>{weeks > 0 ? <>Target reached <b>{weeks} {weeks === 1 ? "week" : "weeks"}</b> in a row. </> : null}{thisWeek} of {state.profile.daysPerWeek} workouts this week.</p>

      <Week state={state} today={today} />
      <Checks state={state} today={today} />

      <section>
        <h2>Weight</h2>
        <WeightForm state={state} today={today} />
        {points.length > 1 ? (
          <>
            {kgPerWeek !== null && <p>Changing by <b>{signed(kgPerWeek)} kg</b> a week. The line is your 7-day average, the dots are single days.</p>}
            <LineChart title={`Weight chart, ${showDay(points[0].date)} to ${showDay(points.at(-1).date)}`} unit="kg"
              line={points.map(({date, kg}) => ({date, value: kg}))} dots={state.weights.map(({date, kg}) => ({date, value: kg}))} goal={state.profile.goalKg} />
          </>
        ) : <p className="hint">Log your weight on two different days to see a chart here.</p>}
      </section>

      <section>
        <h2>Strength records</h2>
        {best.length === 0 ? <p className="hint">Finish your first workout and your records will show here.</p> : (
          <>
            <div className="lift-chart" ref={chart}>
              <h3>{exercise(lift).name}</h3>
              {series.length > 1
                ? <LineChart key={lift} title={`${exercise(lift).name} chart`} unit={UNITS[best.find(([id]) => id === lift)[1].unit]} line={series} goal={goalLift} />
                : <p className="hint">Do this exercise on two different days to see a chart.</p>}
            </div>
            <ul className="moves pick lifts">
              {best.slice(0, all ? undefined : FEW).map(([id, {value, unit, date}]) => (
                <li key={id}>
                  <button type="button" aria-current={id === lift ? "true" : undefined} onClick={() => show(id)}>
                    <FormThumb id={id} />
                    <span><b>{exercise(id).name}</b><small>{showDay(date)}</small></span>
                    <b>{showNumber(value)} {UNITS[unit]}</b>
                  </button>
                </li>
              ))}
            </ul>
            {best.length > FEW && !all && <button type="button" onClick={() => setAll(true)}>Show all {best.length} records</button>}
            <p className="hint">Numbers in kg are your estimated one-rep best, worked out from your sets.</p>
          </>
        )}
      </section>

      {state.sessions.length > 0 && (
        <details className="fold">
          <summary>Past workouts ({state.sessions.length})</summary>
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
