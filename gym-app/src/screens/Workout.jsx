import {useEffect, useRef, useState} from "react";
import Barbell, {Dumbbell, platesText} from "../ui/Barbell.jsx";
import Dialog from "../ui/Dialog.jsx";
import Stepper from "../ui/Stepper.jsx";
import {candidates, exercise} from "../logic/exercises.js";
import {planItem} from "../logic/plan.js";
import {finishSession, prescribe} from "../logic/progress.js";
import {showNumber, showTarget} from "../format.js";
import {startTimer, stopTimer} from "../timer.js";
import {update} from "../store.js";
import {changeItem, changeSet, changeWeight, completeSet} from "../workout.js";

const isDone = item => item.sets.every(set => set.done);

function Swap({state, itemIndex, onClose}) {
  const item = state.active.items[itemIndex];
  const {pattern, name} = exercise(item.exerciseId);
  const used = state.active.items.map(other => other.exerciseId);
  const options = candidates(pattern, state.profile.equipment).filter(({id}) => !used.includes(id));
  const [picked, setPicked] = useState(options[0]?.id ?? null);

  function swap(always) {
    // Sets, reps and rest belong to the exercise: a plank counts seconds, a crunch counts reps.
    const plan = planItem(picked, state.profile);
    const {weight, reps, sets} = prescribe(plan, state.sessions, state.profile, state.active.date);
    changeItem(itemIndex, () => ({
      exerciseId: picked,
      target: {weight, reps, sets},
      rest: plan.rest,
      sets: Array.from({length: sets}, () => ({weight, reps, done: false}))
    }));
    if (always) {
      update(now => ({
        ...now,
        plan: {
          ...now.plan,
          days: now.plan.days.map((day, index) => index !== now.nextDay % now.plan.days.length ? day : {
            ...day,
            items: day.items.map(other => other.exerciseId === item.exerciseId ? plan : other)
          })
        }
      }));
    }
    onClose();
  }

  return (
    <Dialog title={`Replace ${name}`} onClose={onClose}>
      {options.length === 0 ? <p>There is no other option for this with your equipment.</p> : (
        <fieldset className="choice">
          <legend className="hidden">Exercise</legend>
          <div className="choice-list">
            {options.map(({id, name: label, cue}) => (
              <label key={id}>
                <input type="radio" name="swap" checked={picked === id} onChange={() => setPicked(id)} />
                <span><b>{label}</b><small>{cue}</small></span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div className="actions">
        {options.length > 0 && <button type="button" className="primary" onClick={() => swap(false)}>Change for today</button>}
        {options.length > 0 && <button type="button" onClick={() => swap(true)}>Change for good</button>}
        <button type="button" onClick={onClose}>No thanks</button>
      </div>
    </Dialog>
  );
}

function Lift({state, item, itemIndex, onSwap}) {
  const move = exercise(item.exerciseId);
  const [picked, setPicked] = useState(null);
  const started = item.sets.some(set => set.done);
  const open = item.sets.find(set => !set.done) ?? item.sets.at(-1);
  const set = picked === null ? null : item.sets[picked];
  const {why} = prescribe({exerciseId: item.exerciseId, sets: item.target.sets, reps: item.target.reps, rest: item.rest}, state.sessions, state.profile, state.active.date);
  const timed = move.kind === "timed";

  function tap(index) {
    setPicked(index);
    if (item.sets[index].done) return;
    if (timed) startTimer(item.sets[index].reps, {kind: "hold", itemIndex, setIndex: index});
    else completeSet(itemIndex, index);
  }

  return (
    <section className="lift">
      {move.kind === "barbell" && <Barbell kg={open.weight} />}
      {move.kind === "dumbbell" && <Dumbbell />}
      <h1>{move.name}</h1>
      <p className="cue">{move.cue}</p>
      {open.weight === null ? <p className="big">{showTarget(move.kind, open)}</p> : (
        <>
          <Stepper label="Weight" value={showNumber(open.weight)} unit={move.kind === "dumbbell" ? "kg in each hand" : "kg"} less="Less weight" more="More weight"
            min={-1} onStep={direction => changeWeight(itemIndex, direction)} />
          {move.kind === "barbell" && <p className="big-note">{platesText(open.weight)}</p>}
        </>
      )}
      <p className="why-line">{why}</p>
      <div className="sets" role="group" aria-label="Sets">
        {item.sets.map(({reps, done}, index) => (
          <button key={index} type="button" className="set" aria-pressed={done} data-picked={picked === index || undefined}
            aria-label={`Set ${index + 1}, ${reps} ${timed ? "sec" : "reps"}${done ? ", done" : ""}`} onClick={() => tap(index)}>
            <b>{reps}</b>
          </button>
        ))}
      </div>
      {set?.done ? (
        <div className="fix">
          <Stepper label={`How many in set ${picked + 1}?`} value={set.reps} unit={timed ? "sec done" : "reps done"} less="One less" more="One more" onStep={direction => changeSet(itemIndex, picked, {reps: Math.max(0, set.reps + direction * (timed ? 5 : 1))})} />
          <button type="button" className="link" onClick={() => { changeSet(itemIndex, picked, {done: false, reps: item.target.reps}); setPicked(null); stopTimer(); }}>Reopen set {picked + 1}</button>
        </div>
      ) : (
        <p className="hint">{timed ? "Tap a set to start its timer." : "Tap a set's number when you finish it. If you did fewer reps, change the number after."}</p>
      )}
      {!started && <button type="button" className="link" onClick={onSwap}>Machine busy? Change exercise</button>}
    </section>
  );
}

export default function Workout({state}) {
  const {active} = state;
  const firstOpen = Math.max(0, active.items.findIndex(item => !isDone(item)));
  const [current, setCurrent] = useState(firstOpen);
  const [dialog, setDialog] = useState(null);
  const top = useRef(null);
  const index = Math.min(current, active.items.length - 1);
  const item = active.items[index];
  const left = active.items.reduce((sum, other) => sum + other.sets.filter(set => !set.done).length, 0);
  const total = active.items.reduce((sum, other) => sum + other.sets.length, 0);
  const next = active.items.findIndex((other, at) => at !== index && !isDone(other));

  useEffect(() => {
    top.current?.scrollIntoView?.({block: "start"});
  }, [index]);

  function finish() {
    stopTimer();
    update(now => finishSession(now, new Date().toISOString()));
    window.scrollTo(0, 0);
  }

  function drop() {
    stopTimer();
    update(now => ({...now, active: null}));
  }

  return (
    <div className="workout" ref={top}>
      <p className="steps">{active.dayName}, exercise {index + 1} of {active.items.length}</p>
      <Lift key={`${index}-${item.exerciseId}`} state={state} item={item} itemIndex={index} onSwap={() => setDialog("swap")} />
      <div className="actions">
        {isDone(item) && next >= 0 && <button type="button" className="primary" onClick={() => setCurrent(next)}>Next: {exercise(active.items[next].exerciseId).name}</button>}
        {left === 0 && <button type="button" className="primary" onClick={finish}>Finish workout</button>}
      </div>
      <h2>Today's list</h2>
      <ol className="moves pick">
        {active.items.map((other, at) => (
          <li key={other.exerciseId}>
            <button type="button" aria-current={at === index ? "step" : undefined} onClick={() => setCurrent(at)}>
              <span>{exercise(other.exerciseId).name}</span>
              <b>{other.sets.filter(set => set.done).length} / {other.sets.length}</b>
            </button>
          </li>
        ))}
      </ol>
      {left > 0 && <div className="actions"><button type="button" onClick={() => setDialog("finish")}>End here</button></div>}

      {dialog === "swap" && <Swap state={state} itemIndex={index} onClose={() => setDialog(null)} />}
      {dialog === "finish" && (
        <Dialog title={left === total ? "Delete this workout?" : `${left} ${left === 1 ? "set" : "sets"} left`} onClose={() => setDialog(null)}>
          <p>{left === total ? "You have not done any sets yet, so nothing will be saved." : "The sets you did will be saved. Exercises you did not start keep the same weight."}</p>
          <div className="actions">
            {left < total && <button type="button" className="primary" onClick={finish}>Save and finish</button>}
            {left === total && <button type="button" className="primary" onClick={drop}>Delete workout</button>}
            <button type="button" onClick={() => setDialog(null)}>Keep going</button>
            {left < total && <button type="button" className="danger" onClick={drop}>Delete without saving</button>}
          </div>
        </Dialog>
      )}
    </div>
  );
}
