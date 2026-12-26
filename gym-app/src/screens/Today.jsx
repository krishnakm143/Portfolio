import {useState} from "react";
import Workout from "./Workout.jsx";
import {BodyMap, Cheer, FormLoop, FormThumb} from "../ui/FormView.jsx";
import HowTo from "../ui/HowTo.jsx";
import TabIcon from "../ui/TabIcon.jsx";
import TuneCard from "../ui/TuneCard.jsx";
import {exercise} from "../logic/exercises.js";
import {dayLoad, levelsOf, minutesOf} from "../logic/muscles.js";
import {prescribe, startSession} from "../logic/progress.js";
import {newRecords} from "../logic/records.js";
import {streak} from "../logic/streak.js";
import {showDay, showNumber, showTarget, UNITS, WORKING} from "../format.js";
import {update} from "../store.js";

function Week({state, today}) {
  const {weeks, thisWeek} = streak(state.sessions, state.profile.daysPerWeek, today);
  const goal = state.profile.daysPerWeek;
  return (
    <div className="week">
      <p><b>{thisWeek} of {goal}</b> workouts this week{weeks > 0 && <small>Target reached {weeks} {weeks === 1 ? "week" : "weeks"} in a row</small>}</p>
      <div aria-hidden="true">{Array.from({length: goal}, (_, i) => <i key={i} data-done={i < thisWeek || undefined} />)}</div>
    </div>
  );
}

function Hero({today, title, note, children}) {
  return (
    <header className="hero">
      {children}
      <p className="hero-date">{showDay(today)}</p>
      <a className="hero-settings" href="#/settings" aria-label="Settings"><TabIcon name="settings" /></a>
      <div className="hero-text"><h1>{title}</h1><p>{note}</p></div>
    </header>
  );
}

function Preview({day, state, today}) {
  const [open, setOpen] = useState(null);
  const load = dayLoad(day);
  const names = Object.entries(load).sort(([, a], [, b]) => b - a).map(([muscle]) => WORKING[muscle]);
  return (
    <>
      <section>
        <h2>Exercises</h2>
        <ol className="moves pick lifts">
          {day.items.map(item => {
            const move = exercise(item.exerciseId);
            const next = prescribe(item, state.sessions, state.profile, today);
            return (
              <li key={item.exerciseId}>
                <button type="button" aria-haspopup="dialog" onClick={() => setOpen(move.id)}>
                  <FormThumb id={move.id} />
                  <span><b>{move.name}</b><small>{next.sets} × {move.kind === "timed" ? `${next.reps} sec` : next.reps}{next.weight === null ? "" : `, ${showNumber(next.weight)} kg`}</small></span>
                  <span className="how">See form</span>
                </button>
              </li>
            );
          })}
        </ol>
      </section>
      <section className="muscles">
        <h2>Muscles you train today</h2>
        <div className="muscle-map">
          <BodyMap levels={levelsOf(load, 6)} label={names.join(", ")} />
          <ul className="names">{names.map(name => <li key={name}>{name}</li>)}</ul>
        </div>
      </section>
      {open && <HowTo id={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function Finished({session, state, today}) {
  const earlier = state.sessions.filter(item => item.id !== session.id);
  const records = newRecords(session, earlier);
  const planned = state.plan.days.flatMap(day => day.items);
  return (
    <section>
      {records.length > 0 && (
        <div className="record">
          <h2>New record</h2>
          {records.map(({exerciseId, value, unit}) => (
            <p key={exerciseId}>{exercise(exerciseId).name} <b>{showNumber(value)} {UNITS[unit]}</b>{unit === "kg" && " (estimated one-rep best)"}</p>
          ))}
        </div>
      )}
      <h2>Next time</h2>
      <ul className="moves why">
        {session.items.filter(item => item.sets.some(set => set.done)).map(item => {
          const move = exercise(item.exerciseId);
          const plan = planned.find(other => other.exerciseId === item.exerciseId) ?? {exerciseId: item.exerciseId, sets: item.target.sets, reps: item.target.reps, rest: item.rest};
          const next = prescribe(plan, state.sessions, state.profile, today);
          return (
            <li key={item.exerciseId}>
              <span>{move.name}<small>{next.why}</small></span>
              <b>{showTarget(move.kind, next)}</b>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default function Today({state, today}) {
  const [again, setAgain] = useState(false);
  if (state.active) return <Workout state={state} />;

  const done = state.sessions.findLast(session => session.date === today);
  const day = state.plan.days[state.nextDay % state.plan.days.length];
  const begin = () => {
    update(now => ({...now, active: startSession(now, today, new Date().toISOString())}));
    window.scrollTo(0, 0);
  };
  const {condition, doctorOk} = state.profile;
  const tuned = state.tuning.log.findLast(entry => !entry.seen);

  if (done && !again) {
    const sets = done.items.reduce((sum, item) => sum + item.sets.filter(set => set.done).length, 0);
    return (
      <>
        <Hero today={today} title="Workout done" note={`${done.dayName}, ${sets} sets done`}><Cheer /></Hero>
        <Week state={state} today={today} />
        {tuned && <TuneCard entry={tuned} />}
        <Finished session={done} state={state} today={today} />
        <div className="actions"><button type="button" onClick={() => setAgain(true)}>See next workout</button></div>
      </>
    );
  }
  return (
    <>
      <Hero today={today} title={day.name} note={`${day.items.length} exercises, about ${minutesOf(day.items)} min`}><FormLoop id={day.items[0].exerciseId} /></Hero>
      <Week state={state} today={today} />
      {tuned && <TuneCard entry={tuned} />}
      {condition && !doctorOk && (
        <p className="note">You told us about a medical condition. Ask a doctor before you start. If they say yes, update it in Settings.</p>
      )}
      <Preview day={day} state={state} today={today} />
      <div className="actions sticky"><button type="button" className="primary" onClick={begin}>Start workout</button></div>
    </>
  );
}
