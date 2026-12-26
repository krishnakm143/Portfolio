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
    <Dialog title={`${name} ki jagah`} onClose={onClose}>
      {options.length === 0 ? <p>Tumhare saaman se iska koi aur option nahi hai.</p> : (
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
        {options.length > 0 && <button type="button" className="primary" onClick={() => swap(false)}>Sirf aaj badlo</button>}
        {options.length > 0 && <button type="button" onClick={() => swap(true)}>Hamesha ke liye badlo</button>}
        <button type="button" onClick={onClose}>Rehne do</button>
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
          <Stepper label="Weight" value={showNumber(open.weight)} unit={move.kind === "dumbbell" ? "kg ek haath mein" : "kg"} less="Weight kam karo" more="Weight badhao"
            min={-1} onStep={direction => changeWeight(itemIndex, direction)} />
          {move.kind === "barbell" && <p className="big-note">{platesText(open.weight)}</p>}
        </>
      )}
      <p className="why-line">{why}</p>
      <div className="sets" role="group" aria-label="Sets">
        {item.sets.map(({reps, done}, index) => (
          <button key={index} type="button" className="set" aria-pressed={done} data-picked={picked === index || undefined}
            aria-label={`Set ${index + 1}, ${reps} ${timed ? "sec" : "reps"}${done ? ", ho gaya" : ""}`} onClick={() => tap(index)}>
            <b>{reps}</b>
          </button>
        ))}
      </div>
      {set?.done ? (
        <div className="fix">
          <Stepper label={`Set ${picked + 1} mein kitne hue`} value={set.reps} unit={timed ? "sec hue" : "reps hue"} less="Ek kam" more="Ek zyada" onStep={direction => changeSet(itemIndex, picked, {reps: Math.max(0, set.reps + direction * (timed ? 5 : 1))})} />
          <button type="button" className="link" onClick={() => { changeSet(itemIndex, picked, {done: false, reps: item.target.reps}); setPicked(null); stopTimer(); }}>Set {picked + 1} wapas kholo</button>
        </div>
      ) : (
        <p className="hint">{timed ? "Set par tap karo, timer chalega." : "Set poora hone par uske number par tap karo. Kam reps hue to baad mein number badal lo."}</p>
      )}
      {!started && <button type="button" className="link" onClick={onSwap}>Machine khaali nahi? Exercise badlo</button>}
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
      <p className="steps">{active.dayName}, exercise {index + 1} / {active.items.length}</p>
      <Lift key={`${index}-${item.exerciseId}`} state={state} item={item} itemIndex={index} onSwap={() => setDialog("swap")} />
      <div className="actions">
        {isDone(item) && next >= 0 && <button type="button" className="primary" onClick={() => setCurrent(next)}>Agla: {exercise(active.items[next].exerciseId).name}</button>}
        {left === 0 && <button type="button" className="primary" onClick={finish}>Workout khatam karo</button>}
      </div>
      <h2>Aaj ki list</h2>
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
      {left > 0 && <div className="actions"><button type="button" onClick={() => setDialog("finish")}>Yahin khatam karo</button></div>}

      {dialog === "swap" && <Swap state={state} itemIndex={index} onClose={() => setDialog(null)} />}
      {dialog === "finish" && (
        <Dialog title={left === total ? "Workout hata dein?" : `${left} sets baaki hain`} onClose={() => setDialog(null)}>
          <p>{left === total ? "Abhi tak koi set nahi hua, isliye kuch save nahi hoga." : "Jo sets hue wo save honge. Jo exercise shuru nahi hui uska weight nahi badlega."}</p>
          <div className="actions">
            {left < total && <button type="button" className="primary" onClick={finish}>Save karke khatam karo</button>}
            {left === total && <button type="button" className="primary" onClick={drop}>Workout hatao</button>}
            <button type="button" onClick={() => setDialog(null)}>Workout jaari rakho</button>
            {left < total && <button type="button" className="danger" onClick={drop}>Bina save kiye hatao</button>}
          </div>
        </Dialog>
      )}
    </div>
  );
}
