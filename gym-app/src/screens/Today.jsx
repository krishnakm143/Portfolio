import {useState} from "react";
import Workout from "./Workout.jsx";
import Barbell, {Dumbbell, platesText} from "../ui/Barbell.jsx";
import {exercise} from "../logic/exercises.js";
import {prescribe, startSession} from "../logic/progress.js";
import {newRecords} from "../logic/records.js";
import {streak} from "../logic/streak.js";
import {showDay, showNumber, showTarget, UNITS} from "../format.js";
import {update} from "../store.js";

function Header({children, today}) {
  return (
    <header className="top">
      <p>{showDay(today)}</p>
      <a className="link" href="#/settings">Settings</a>
      <h1>{children}</h1>
    </header>
  );
}

function StreakLine({state, today}) {
  const {weeks, thisWeek} = streak(state.sessions, state.profile.daysPerWeek, today);
  return (
    <p className="lead">
      {thisWeek} of {state.profile.daysPerWeek} workouts this week.
      {weeks > 0 && ` Target reached ${weeks} ${weeks === 1 ? "week" : "weeks"} in a row.`}
    </p>
  );
}

function Preview({state, today, hero}) {
  const day = state.plan.days[state.nextDay % state.plan.days.length];
  const list = day.items.map(item => ({item, move: exercise(item.exerciseId), next: prescribe(item, state.sessions, state.profile, today)}));
  const first = list[0];
  return (
    <section className="lift">
      {hero && (
        <>
          {first.move.kind === "barbell" && <Barbell kg={first.next.weight} />}
          {first.move.kind === "dumbbell" && <Dumbbell />}
          <p className="big">{showTarget(first.move.kind, first.next)}</p>
          <p className="big-note">{first.move.name}{first.move.kind === "barbell" && `. ${platesText(first.next.weight)}`}</p>
        </>
      )}
      <ol className="moves">
        {list.map(({item, move, next}) => (
          <li key={item.exerciseId}>
            <span>{move.name}</span>
            <b>{next.sets} × {move.kind === "timed" ? `${next.reps} sec` : next.reps}</b>
            <span className="kg">{next.weight === null ? "" : `${showNumber(next.weight)} kg`}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Finished({session, state, today}) {
  const earlier = state.sessions.filter(item => item.id !== session.id);
  const records = newRecords(session, earlier);
  const sets = session.items.reduce((sum, item) => sum + item.sets.filter(set => set.done).length, 0);
  const planned = state.plan.days.flatMap(day => day.items);
  return (
    <section>
      <p className="lead">{session.dayName}: {sets} sets done.</p>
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

  if (done && !again) {
    return (
      <>
        <Header today={today}>Today's workout is done</Header>
        <StreakLine state={state} today={today} />
        <Finished session={done} state={state} today={today} />
        <div className="actions"><button type="button" onClick={() => setAgain(true)}>See next workout</button></div>
      </>
    );
  }
  return (
    <>
      <Header today={today}>{day.name}</Header>
      <StreakLine state={state} today={today} />
      {condition && !doctorOk && (
        <p className="note">You told us about a medical condition. Ask a doctor before you start. If they say yes, update it in Settings.</p>
      )}
      <Preview state={state} today={today} hero />
      <div className="actions sticky"><button type="button" className="primary" onClick={begin}>Start workout</button></div>
    </>
  );
}
