import {useCallback, useEffect, useRef, useState} from "react";
import Barbell, {platesText} from "../ui/Barbell.jsx";
import Dialog from "../ui/Dialog.jsx";
import Countdown from "../ui/Countdown.jsx";
import CountIn, {countsIn} from "../ui/CountIn.jsx";
import FormView, {FormThumb, Resting, usePainter} from "../ui/FormView.jsx";
import HowTo from "../ui/HowTo.jsx";
import {morph, still} from "../ui/morph.js";
import TabIcon from "../ui/TabIcon.jsx";
import {useAwake} from "../ui/useAwake.js";
import Stepper from "../ui/Stepper.jsx";
import {candidates, exercise, hasSides, inEachHand} from "../logic/exercises.js";
import {planItem} from "../logic/plan.js";
import {finishSession, prescribe} from "../logic/progress.js";
import {longClock, showNumber, showTarget} from "../format.js";
import {go as leave} from "../route.js";
import {addTime, readySound, ring, stopTimer, tick, useLeft, useTimer} from "../timer.js";
import {update} from "../store.js";
import {changeItem, changeSet, changeWeight, completeSet, endHold, startHold} from "../workout.js";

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
              <label key={id} className="with-thumb">
                <input type="radio" name="swap" checked={picked === id} onChange={() => setPicked(id)} />
                <FormThumb id={id} />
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

// Reps of one set, before or after it.
function Reps({item, itemIndex, setIndex, timed, label}) {
  const {reps} = item.sets[setIndex];
  return (
    <Stepper label={label} value={reps} unit={timed ? "sec" : "reps"} less="One less" more="One more"
      onStep={direction => changeSet(itemIndex, setIndex, {reps: Math.max(0, reps + direction * (timed ? 5 : 1))})} />
  );
}

// The break between two sets: time left, what was done, what comes next.
function Rest({active, timer, picked, next, onSkip}) {
  const left = useLeft();
  const item = active.items[timer.itemIndex];
  const setIndex = picked ?? timer.setIndex;
  const set = item?.sets[setIndex];
  const move = item && exercise(item.exerciseId);
  const nextMove = next && exercise(next.item.exerciseId);
  return (
    <>
      <Countdown label="Rest" left={left} seconds={timer.seconds}><Resting /></Countdown>
      {set?.done && (
        <div className="did">
          <p><b>Set {setIndex + 1} done</b>{set.weight === null ? "" : <>, {showNumber(set.weight)}&nbsp;kg</>}<small>Did more or less?</small></p>
          <Reps item={item} itemIndex={timer.itemIndex} setIndex={setIndex} timed={move.kind === "timed"} label={`How many in set ${setIndex + 1}?`} />
        </div>
      )}
      {next && (
        <div className="card up-next">
          <FormThumb id={nextMove.id} />
          <p>Next<b>{nextMove.name}</b><small>Set {next.setIndex + 1} of {next.item.sets.length}, {showTarget(nextMove.kind, next.item.sets[next.setIndex])}</small></p>
        </div>
      )}
      <div className="actions sticky" data-row>
        <button type="button" className="primary" onClick={onSkip}>Start now</button>
        <button type="button" onClick={() => addTime(30)}>+30 sec</button>
      </div>
    </>
  );
}

function Lift({state, item, itemIndex, next, onSkip, onSwap, children}) {
  const {active} = state;
  const move = exercise(item.exerciseId);
  const timer = useTimer();
  const left = useLeft();
  const paint = usePainter();
  const [picked, setPicked] = useState(null);
  const [count, setCount] = useState(0);
  const [guide, setGuide] = useState(false);
  const place = useRef(null);
  const timed = move.kind === "timed";
  const waiting = item.sets.findIndex(({done}) => !done);
  const started = item.sets.some(set => set.done);
  const at = picked ?? waiting;
  const set = item.sets[at];
  const open = item.sets[waiting] ?? item.sets.at(-1);
  const resting = timer?.kind === "rest";
  const holding = timer?.kind === "hold" && timer.itemIndex === itemIndex;
  const ready = holding && left > timer.seconds;
  const {why} = prescribe({exerciseId: item.exerciseId, sets: item.target.sets, reps: item.target.reps, rest: item.rest}, state.sessions, state.profile, active.date);
  const following = waiting >= 0 ? {item, setIndex: waiting} : next && {item: next, setIndex: next.sets.findIndex(({done}) => !done)};

  // The last seconds of a break and of getting into position can be heard.
  const beat = ready ? left - timer.seconds : resting ? left : 0;
  useEffect(() => {
    if (beat > 0 && beat <= 3) tick();
  }, [beat]);
  useEffect(() => {
    if (holding && !ready) tick(true);
  }, [holding, ready]);

  // What to look at is at the top, so the screen goes there when the scene changes.
  const scene = resting ? "rest" : holding ? "hold" : count > 0 ? "count" : "set";
  const seen = useRef(scene);
  useEffect(() => {
    if (seen.current !== scene) place.current?.closest(".workout")?.scrollIntoView?.({block: "start", behavior: still() ? "auto" : "smooth"});
    seen.current = scene;
  }, [scene]);

  function finish(index) {
    morph(() => {
      setCount(0);
      setPicked(null);
      completeSet(itemIndex, index);
    });
  }

  function tap(index) {
    if (item.sets[index].done) return setPicked(index);
    if (timed) {
      setPicked(null);
      startHold(itemIndex, index);
    } else finish(index);
  }

  // Less than five seconds is no hold. When one side stops early, the other gets the same time.
  const held = holding ? timer.seconds - left : 0;
  const stopHold = () => held < 5 ? stopTimer() : morph(() => {
    stopTimer();
    endHold({...timer, seconds: held});
  });

  function reopen() {
    changeSet(itemIndex, picked, {done: false, reps: item.target.reps});
    setPicked(null);
    stopTimer();
  }

  return (
    <section className="lift" ref={place}>
      <div>
        <h1>{move.name}</h1>
        <p className="target">{item.sets.length} {item.sets.length === 1 ? "set" : "sets"} of {timed ? `${item.target.reps} sec` : item.target.reps}{open.weight !== null && <>, <b>{showNumber(open.weight)} kg</b></>}</p>
      </div>
      {resting ? null : (
        <FormView key="form" id={item.exerciseId} small count={count} rounds={hasSides(move) ? 2 : 1} quiet={holding} onGuide={() => setGuide(true)} onCounted={() => { ring(); finish(waiting); }}>
          {holding && (
            <p className="form-count" role="timer" aria-label={ready ? "Get ready" : "Hold"}>
              <b>{ready ? left - timer.seconds : left}</b><span>{ready ? (timer.other ? "Switch sides" : "Get ready") : "seconds left"}</span>
            </p>
          )}
          {holding && <i className="form-bar"><i style={{transform: `scaleX(${ready ? 0 : 1 - left / timer.seconds})`}} /></i>}
        </FormView>
      )}
      <div className="sets" role="group" aria-label="Sets" style={{order: resting ? 1 : undefined}}>
        {item.sets.map(({reps, done}, index) => (
          <button key={index} type="button" className="set" aria-pressed={done} data-picked={picked === index || undefined} data-next={waiting === index || undefined} disabled={count > 0 || holding}
            aria-label={`Set ${index + 1}, ${reps} ${timed ? "sec" : "reps"}${done ? ", done" : ""}`} onClick={() => tap(index)}>
            <b>{reps}</b>
          </button>
        ))}
      </div>
      {resting ? <Rest active={active} timer={timer} picked={timer.itemIndex === itemIndex ? picked : null} next={following} onSkip={onSkip} /> : (
        <>
          {set && !count && !holding && (
            <div className="dials" data-one={set.weight === null || set.done || undefined}>
              {set.weight !== null && !set.done && (
                <Stepper label="Weight" value={showNumber(set.weight)} unit={inEachHand(move) ? "kg each" : "kg"} less="Less weight" more="More weight" min={-1} onStep={direction => changeWeight(itemIndex, direction)} />
              )}
              <Reps item={item} itemIndex={itemIndex} setIndex={at} timed={timed} label={set.done ? `How many in set ${at + 1}?` : `Set ${at + 1}`} />
              {set.done && <button type="button" className="link" onClick={reopen}>Reopen set {at + 1}</button>}
            </div>
          )}
          <div className="actions sticky" data-row={(!timed && waiting >= 0 && paint && !count) || undefined}>
            {holding && <button type="button" className={held < 5 ? "wide" : "primary"} onClick={stopHold}>{held < 5 ? "Cancel" : timer.again ? "Stop this side" : "Stop and save"}</button>}
            {count > 0 && <button type="button" className="primary" onClick={() => setCount(0)}>Stop counting</button>}
            {!holding && !count && waiting >= 0 && <button type="button" className="primary" onClick={() => tap(waiting)}>{timed ? `Start set ${waiting + 1}` : `Set ${waiting + 1} done`}</button>}
            {!timed && !count && waiting >= 0 && paint && <button type="button" className="with-me" onClick={() => { readySound(); setPicked(null); setCount(item.sets[waiting].reps); }}>Count with me</button>}
            {children}
          </div>
          {move.kind === "barbell" && waiting >= 0 && (
            <div className="card load"><Barbell kg={open.weight} /><p>{platesText(open.weight)}</p></div>
          )}
          <div className="card tips"><p className="why-line">{why}</p><p>{move.cue}</p></div>
          {!started && !count && !holding && <button type="button" className="link" onClick={onSwap}>Machine busy? Change exercise</button>}
        </>
      )}
      {guide && <HowTo id={item.exerciseId} onClose={() => setGuide(false)} />}
    </section>
  );
}

// The time since the start, renewed every second.
function Elapsed({since}) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return <b className="elapsed">{longClock(Math.max(0, Math.floor((now - Date.parse(since)) / 1000)))}</b>;
}

export default function Workout({state}) {
  const {active} = state;
  const firstOpen = Math.max(0, active.items.findIndex(item => !isDone(item)));
  const [current, setCurrent] = useState(firstOpen);
  const timer = useTimer();
  const before = useRef(timer);
  const [dialog, setDialog] = useState(null);
  const top = useRef(null);
  const [counting, setCounting] = useState(countsIn);
  const counted = useCallback(() => setCounting(false), []);
  const index = Math.min(current, active.items.length - 1);
  const item = active.items[index];
  const left = active.items.reduce((sum, other) => sum + other.sets.filter(set => !set.done).length, 0);
  const total = active.items.reduce((sum, other) => sum + other.sets.length, 0);
  const next = active.items.findIndex((other, at) => at !== index && !isDone(other));

  useAwake();

  const go = at => morph(() => setCurrent(at));
  // After the break that follows the last set, the next exercise comes up by itself.
  useEffect(() => {
    if (before.current?.kind === "rest" && !timer && isDone(item) && next >= 0) go(next);
    before.current = timer;
  }, [timer, item, next]);

  const skip = () => morph(() => {
    before.current = null;
    stopTimer();
    if (isDone(item) && next >= 0) setCurrent(next);
  });

  useEffect(() => {
    top.current?.scrollIntoView?.({block: "start"});
  }, [index]);

  // The workout leaves no step back in the browser, because it is over.
  const end = change => leave("today", () => {
    stopTimer();
    update(change);
  }, true);
  const finish = () => end(now => finishSession(now, new Date().toISOString()));
  const drop = () => end(now => ({...now, active: null}));

  return (
    <div className="workout" ref={top}>
      {counting && <CountIn onDone={counted} />}
      <header className="workout-top">
        <button type="button" className="round" aria-label="Back to Today, the workout keeps running" onClick={() => leave("today", null, true)}><TabIcon name="down" /></button>
        <p><Elapsed since={active.startedAt} /><small>{active.dayName}, exercise {index + 1} of {active.items.length}</small></p>
        <button type="button" className="end" aria-label="End workout" onClick={left === 0 ? finish : () => setDialog("finish")}>End</button>
        <div className="segments" aria-hidden="true">
          {active.items.map((other, at) => <i key={other.exerciseId} data-now={at === index || undefined}><i style={{transform: `scaleX(${other.sets.filter(set => set.done).length / other.sets.length})`}} /></i>)}
        </div>
      </header>
      <Lift key={`${index}-${item.exerciseId}`} state={state} item={item} itemIndex={index} next={active.items[next]} onSkip={skip} onSwap={() => setDialog("swap")}>
        {isDone(item) && next >= 0 && <button type="button" className="primary" onClick={() => go(next)}>Next: {exercise(active.items[next].exerciseId).name}</button>}
        {left === 0 && <button type="button" className="primary" onClick={finish}>Finish workout</button>}
      </Lift>
      <section className="card">
        <h2>Today's list</h2>
        <ol className="moves pick">
          {active.items.map((other, at) => (
            <li key={other.exerciseId}>
              <button type="button" aria-current={at === index ? "step" : undefined} onClick={() => { before.current = null; stopTimer(); go(at); }}>
                <FormThumb id={other.exerciseId} />
                <span>{exercise(other.exerciseId).name}</span>
                <b>{other.sets.filter(set => set.done).length} / {other.sets.length}</b>
              </button>
            </li>
          ))}
        </ol>
      </section>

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
