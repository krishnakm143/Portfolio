import {useRef, useState} from "react";
import {NewAwards} from "../ui/Awards.jsx";
import {wantCountIn} from "../ui/CountIn.jsx";
import Disc from "../ui/Disc.jsx";
import {Go} from "../ui/Dock.jsx";
import Facts from "../ui/Facts.jsx";
import {BodyMap, Cheer, FormLoop, FormThumb} from "../ui/FormView.jsx";
import HowTo from "../ui/HowTo.jsx";
import InstallCard from "../ui/InstallCard.jsx";
import {morph} from "../ui/morph.js";
import TabIcon from "../ui/TabIcon.jsx";
import Tiles from "../ui/Tiles.jsx";
import Top from "../ui/Top.jsx";
import TuneCard from "../ui/TuneCard.jsx";
import {useSeen} from "../ui/useSeen.js";
import {awards} from "../logic/awards.js";
import {addDays, weekStart} from "../logic/dates.js";
import {exercise} from "../logic/exercises.js";
import {dayLoad, levelsOf, minutesOf, sessionLoad} from "../logic/muscles.js";
import {prescribe, startSession} from "../logic/progress.js";
import {newRecords} from "../logic/records.js";
import {streak} from "../logic/streak.js";
import {showFullDay, showNumber, showTarget, UNITS, WORKING} from "../format.js";
import {go} from "../route.js";
import {update} from "../store.js";
import {readySound} from "../timer.js";

const LETTERS = ["M", "T", "W", "T", "F", "S", "S"];

// A plate for every day of training this week.
function Week({state, today}) {
  const goal = state.profile.daysPerWeek;
  const {weeks, thisWeek} = streak(state.sessions, goal, today);
  const trained = new Set(state.sessions.map(({date}) => date));
  const monday = weekStart(today);
  return (
    <a className="card week" href="#/progress">
      <p><b>{thisWeek} of {goal}</b> workouts this week{weeks > 0 && <small>Target reached {weeks} {weeks === 1 ? "week" : "weeks"} in a row</small>}</p>
      <ol aria-hidden="true">
        {LETTERS.map((letter, i) => {
          const date = addDays(monday, i);
          return <li key={date} data-today={date === today || undefined}>{letter}{trained.has(date) ? <Disc style={{"--n": i}} /> : <i />}</li>;
        })}
      </ol>
    </a>
  );
}

// The card at the top. While its button is out of sight, a round one stands beside the bottom bar.
function Hero({title, note, action, running, onAction, children}) {
  const button = useRef(null);
  const seen = useSeen(button);
  return (
    <>
      <section className="card hero">
        {children}
        <div className="hero-text"><h2>{title}</h2><p>{note}</p></div>
        <div className="actions" ref={button}><button type="button" className="primary" onClick={onAction}><TabIcon name="play" size={22} />{action}</button></div>
      </section>
      {!seen && <Go label={`${action}, ${title}`} running={running} onClick={onAction} />}
    </>
  );
}

function Muscles({title, load}) {
  const names = Object.entries(load).filter(([, sets]) => sets > 0).sort(([, a], [, b]) => b - a).map(([muscle]) => WORKING[muscle]);
  return (
    <section className="card muscles">
      <h2>{title}</h2>
      <div className="muscle-map">
        <BodyMap levels={levelsOf(load, 6)} label={names.join(", ")} />
        <ul className="names">{names.map(name => <li key={name}>{name}</li>)}</ul>
      </div>
    </section>
  );
}

function Exercises({day, state, today}) {
  const [open, setOpen] = useState(null);
  return (
    <section className="card">
      <h2>Exercises</h2>
      <p className="hint">Tap one to see the right form</p>
      <ol className="moves pick">
        {day.items.map(item => {
          const move = exercise(item.exerciseId);
          const next = prescribe(item, state.sessions, state.profile, today);
          return (
            <li key={item.exerciseId}>
              <button type="button" aria-haspopup="dialog" onClick={() => setOpen(move.id)}>
                <span className="playable"><FormThumb id={move.id} /><TabIcon name="play" size={18} /></span>
                <span><b>{move.name}</b><small>{next.sets} × {move.kind === "timed" ? `${next.reps} sec` : next.reps}{next.weight === null ? "" : `, ${showNumber(next.weight)} kg`}</small></span>
                <TabIcon name="next" size={18} />
              </button>
            </li>
          );
        })}
      </ol>
      {open && <HowTo id={open} onClose={() => setOpen(null)} />}
    </section>
  );
}

function Finished({session, state, today, children}) {
  const earlier = state.sessions.filter(item => item.id !== session.id);
  const records = newRecords(session, earlier);
  const planned = state.plan.days.flatMap(day => day.items);
  return (
    <>
      <NewAwards list={awards(state).filter(({by}) => by === session.id)} />
      {records.length > 0 && (
        <section className="card record">
          <h2>{records.length === 1 ? "New record" : `${records.length} new records`}</h2>
          <ul>{records.map(({exerciseId, value, unit}) => <li key={exerciseId}>{exercise(exerciseId).name} <b>{showNumber(value)} {UNITS[unit]}</b></li>)}</ul>
          {records.some(({unit}) => unit === "kg") && <small>Numbers in kg are your estimated one-rep best.</small>}
        </section>
      )}
      {children}
      <section className="card">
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
      <Muscles title="Muscles you trained" load={sessionLoad(session)} />
    </>
  );
}

export default function Today({state, today}) {
  const [again, setAgain] = useState(false);
  const {active, plan, profile, tuning} = state;
  const done = state.sessions.findLast(session => session.date === today);
  const day = plan.days[state.nextDay % plan.days.length];
  const tuned = tuning.log.findLast(entry => !entry.seen);

  function begin() {
    readySound();
    wantCountIn();
    go("workout", () => update(now => ({...now, active: startSession(now, today, new Date().toISOString())})));
  }

  const top = <Top title="Today" note={showFullDay(today)}><a className="round" href="#/settings" aria-label="Settings"><TabIcon name="settings" /></a></Top>;

  if (done && !again && !active) {
    return (
      <>
        {top}
        <section className="card hero hero-done">
          <Cheer />
          <div className="hero-text"><h2>Workout done</h2><p>{done.dayName}</p></div>
          <Facts session={done} />
        </section>
        <Finished session={done} state={state} today={today}><Week state={state} today={today} /></Finished>
        {tuned && <TuneCard entry={tuned} />}
        <Tiles state={state} today={today} />
        <InstallCard />
        <div className="actions"><button type="button" onClick={() => morph(() => { setAgain(true); window.scrollTo(0, 0); })}>See next workout</button></div>
      </>
    );
  }

  const sets = active?.items.flatMap(item => item.sets);
  const current = active && (active.items.find(item => item.sets.some(set => !set.done)) ?? active.items.at(-1));
  return (
    <>
      {top}
      {active ? (
        <Hero key="running" title={active.dayName} note={`${sets.filter(set => set.done).length} of ${sets.length} sets done`} action="Back to workout" running onAction={() => go("workout")}><FormLoop id={current.exerciseId} /></Hero>
      ) : (
        <Hero key="next" title={day.name} note={`${day.items.length} exercises, about ${minutesOf(day.items)} min`} action="Start workout" onAction={begin}><FormLoop id={day.items[0].exerciseId} /></Hero>
      )}
      {profile.condition && !profile.doctorOk && (
        <p className="note">You told us about a medical condition. Ask a doctor before you start. If they say yes, update it in Settings.</p>
      )}
      <Week state={state} today={today} />
      <Tiles state={state} today={today} />
      {tuned && <TuneCard entry={tuned} />}
      <InstallCard />
      {!active && (
        <>
          <Exercises day={day} state={state} today={today} />
          <Muscles title="Muscles you train today" load={dayLoad(day)} />
        </>
      )}
    </>
  );
}
