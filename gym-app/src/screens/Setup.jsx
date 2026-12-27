import {useEffect, useRef, useState} from "react";
import Field, {Choice} from "../ui/Field.jsx";
import {FormLoop, FormThumb} from "../ui/FormView.jsx";
import GoalPath from "../ui/GoalPath.jsx";
import InstallCard from "../ui/InstallCard.jsx";
import Restore from "../ui/Restore.jsx";
import {morph} from "../ui/morph.js";
import Count from "../ui/Count.jsx";
import {go} from "../route.js";
import {checkProfile, num} from "../logic/validate.js";
import {buildPlan, canBeLiftGoal} from "../logic/plan.js";
import {exercise} from "../logic/exercises.js";
import {targets} from "../logic/nutrition.js";
import {figureOf} from "../logic/figure.js";
import {eta, goalPath} from "../logic/goal.js";
import {showLongDay} from "../format.js";
import {getState, update, EMPTY} from "../store.js";

const START = {
  goal: null, age: "", sex: null, heightCm: "", startKg: "", goalKg: "", activity: null, experience: null,
  daysPerWeek: null, equipment: null, condition: false, doctorOk: false, liftGoal: null
};

const STEPS = [
  {title: "What do you want?", fields: ["goal"]},
  {title: "Tell us about you", fields: ["age", "sex", "heightCm", "startKg", "goalKg", "activity"]},
  {title: "How will you train?", fields: ["experience", "daysPerWeek", "equipment", "liftGoal"]},
  {title: "One health question", fields: ["condition"]}
];

function liftChoices(draft) {
  if (!draft.equipment || !draft.experience || !draft.daysPerWeek) return [];
  const profile = {...draft, age: num(draft.age), heightCm: num(draft.heightCm), startKg: num(draft.startKg), goalKg: null, liftGoal: null};
  const ids = buildPlan(profile).days.flatMap(day => day.items.map(item => item.exerciseId));
  return [...new Set(ids)].map(exercise).filter(item => canBeLiftGoal(item, draft.equipment));
}

function Height({value, error, onChange}) {
  const [feet, setFeet] = useState(true);
  const cm = num(value);
  const [ft, setFt] = useState(cm ? String(Math.floor(Math.round(cm / 2.54) / 12)) : "");
  const [inch, setInch] = useState(cm ? String(Math.round(cm / 2.54) % 12) : "");
  function change(nextFt, nextInch) {
    setFt(nextFt);
    setInch(nextInch);
    const f = num(nextFt);
    onChange(f === null ? "" : String(Math.round((f * 12 + (num(nextInch) ?? 0)) * 2.54)));
  }
  return (
    <div>
      {feet ? (
        <div className="pair">
          <Field label="Height, feet" inputMode="numeric" value={ft} error={error} onChange={event => change(event.target.value, inch)} />
          <Field label="inch" inputMode="decimal" value={inch} onChange={event => change(ft, event.target.value)} />
        </div>
      ) : (
        <Field label="Height" unit="cm" inputMode="decimal" value={value} error={error} onChange={event => onChange(event.target.value)} />
      )}
      <button type="button" className="link" onClick={() => setFeet(!feet)}>{feet ? "Use cm" : "Use feet"}</button>
    </div>
  );
}

function Summary({profile, plan, today, onStart, onBack}) {
  const {kcal, protein, note} = targets(profile, profile.startKg);
  const first = {...EMPTY, profile, plan, weights: [{date: today, kg: profile.startKg}]};
  const guess = eta(first, today);
  const path = goalPath(first);
  const heading = useRef(null);
  const figure = figureOf({settings: getState().settings, profile});
  useEffect(() => {
    heading.current.focus();
  }, []);
  return (
    <div className="setup">
      <h1 ref={heading} tabIndex={-1}>Your plan is ready</h1>
      <dl className="card facts">
        <div data-tone="kcal"><dt>calories a day</dt><dd><Count value={kcal} /></dd></div>
        <div data-tone="protein"><dt>protein a day</dt><dd><Count value={protein} /><small> g</small></dd></div>
        <div data-tone="train"><dt>workouts a week</dt><dd><Count value={profile.daysPerWeek} /></dd></div>
      </dl>
      {guess.date && (
        <div className="card goal-line">
          <p>You should reach your goal around <b>{showLongDay(guess.date)}</b></p>
          {path && <GoalPath {...path} />}
          <small>The date gets more accurate as you log.</small>
        </div>
      )}
      {note && <p className="note">{note}</p>}
      <ol className="days">
        {plan.days.map((day, index) => (
          <li key={index} className="card" style={{"--n": index}}>
            <h2>{day.name}</h2>
            <div className="thumbs">{day.items.map(item => <FormThumb key={item.exerciseId} id={item.exerciseId} figure={figure} />)}</div>
            <p>{day.items.map(item => exercise(item.exerciseId).name).join(", ")}</p>
          </li>
        ))}
      </ol>
      <div className="actions">
        <button type="button" className="primary" onClick={onStart}>See first workout</button>
        <button type="button" onClick={onBack}>Change answers</button>
      </div>
    </div>
  );
}

// Also used from Settings with `initial`, to change answers later without losing any logs.
export default function Setup({today, initial, onDone}) {
  const [draft, setDraft] = useState(() => initial
    ? {...initial, age: String(initial.age), heightCm: String(initial.heightCm), startKg: String(initial.startKg), goalKg: initial.goalKg === null ? "" : String(initial.goalKg), liftGoal: initial.liftGoal && {...initial.liftGoal, target: String(initial.liftGoal.target)}}
    : START);
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState({});
  const [ready, setReady] = useState(null);
  const form = useRef(null);
  const moved = useRef(false);
  const set = change => setDraft(now => ({...now, ...change}));

  useEffect(() => {
    if (!moved.current) return;
    window.scrollTo(0, 0);
    form.current?.querySelector("h1").focus();
  }, [step]);

  useEffect(() => {
    if (Object.keys(errors).length) form.current?.querySelector("[aria-invalid]")?.focus();
  }, [errors]);

  function next(event) {
    event.preventDefault();
    moved.current = true;
    const checked = checkProfile(draft);
    // An answer can make an earlier one wrong, such as a low weight with fat loss as the goal.
    const wrong = STEPS.findIndex(item => item.fields.some(field => checked.errors[field]));
    if (wrong !== -1 && wrong <= step) {
      setErrors(Object.fromEntries(STEPS[wrong].fields.filter(field => checked.errors[field]).map(field => [field, checked.errors[field]])));
      return morph(() => setStep(wrong));
    }
    setErrors({});
    if (step < STEPS.length - 1) return morph(() => setStep(step + 1));
    const profile = {...checked.profile, createdOn: initial?.createdOn ?? today};
    morph(() => {
      setReady({profile, plan: buildPlan(profile)});
      window.scrollTo(0, 0);
    });
  }

  function start() {
    const {profile, plan} = ready;
    const {kcal} = targets(profile, profile.startKg);
    go("today", () => update(state => ({
      ...state,
      profile,
      plan,
      nextDay: 0,
      active: null,
      // The old checks belong to the old plan.
      tuning: {...state.tuning, checkedOn: today, log: []},
      weights: [...state.weights.filter(item => item.date !== today), {date: today, kg: profile.startKg}],
      calories: {kcal, setOn: today, history: state.calories.history}
    })), true);
    onDone?.();
  }

  if (ready) return <Summary {...ready} today={today} onStart={start} onBack={() => { setReady(null); setStep(0); }} />;

  const figure = figureOf({settings: getState().settings, profile: draft});
  const lifts = draft.goal === "strength" && step === 2 ? liftChoices(draft) : [];
  const lift = lifts.find(item => item.id === draft.liftGoal?.exerciseId);

  return (
    <form className="setup" ref={form} onSubmit={next} noValidate>
      <div className="steps">
        <p>Step {step + 1} of {STEPS.length}</p>
        <div className="segments" aria-hidden="true">{STEPS.map((item, at) => <i key={item.title}><i style={{transform: `scaleX(${Number(at <= step)})`}} /></i>)}</div>
      </div>
      <h1 tabIndex={-1}>{STEPS[step].title}</h1>

      {step === 0 && !initial && <FormLoop id="deadlift" />}
      {step === 0 && (
        <Choice legend="Goal" figure={figure} value={draft.goal} error={errors.goal} onChange={goal => set({goal, liftGoal: null, goalKg: ""})} options={[
          {value: "fat_loss", label: "Fat loss", note: "Lose weight and keep your strength", image: "reverse-lunge"},
          {value: "muscle", label: "Muscle", note: "Gain size and weight", image: "dumbbell-curl"},
          {value: "strength", label: "Strength", note: "Lift heavier", image: "barbell-squat"}
        ]} />
      )}

      {step === 1 && (
        <>
          <Field label="Age" unit="years" inputMode="numeric" value={draft.age} error={errors.age} onChange={event => set({age: event.target.value})} />
          <Choice legend="For working out calories" value={draft.sex} error={errors.sex} columns={3} onChange={sex => set({sex})} options={[
            {value: "male", label: "Male"}, {value: "female", label: "Female"}, {value: "skip", label: "Rather not say"}
          ]} />
          <Height value={draft.heightCm} error={errors.heightCm} onChange={heightCm => set({heightCm})} />
          <Field label="Weight now" unit="kg" inputMode="decimal" value={draft.startKg} error={errors.startKg} onChange={event => set({startKg: event.target.value})} />
          {draft.goal !== "strength" && (
            <Field label="Goal weight" unit="kg" inputMode="decimal" value={draft.goalKg} error={errors.goalKg} onChange={event => set({goalKg: event.target.value})} />
          )}
          <Choice legend="Your usual day" value={draft.activity} error={errors.activity} onChange={activity => set({activity})} options={[
            {value: "sitting", label: "Mostly sitting", note: "Office, studying, driving"},
            {value: "standing", label: "Standing and walking", note: "Shop, teaching, housework"},
            {value: "moving", label: "Physical work", note: "Delivery, construction, farming"}
          ]} />
        </>
      )}

      {step === 2 && (
        <>
          <Choice legend="Gym experience" value={draft.experience} error={errors.experience} onChange={experience => set({experience})} options={[
            {value: "new", label: "New to this", note: "Less than 6 months"},
            {value: "some", label: "Some experience", note: "6 months to 2 years"},
            {value: "regular", label: "Experienced", note: "More than 2 years"}
          ]} />
          <Choice legend="Days a week" value={draft.daysPerWeek} error={errors.daysPerWeek} columns={5} onChange={daysPerWeek => set({daysPerWeek})}
            options={[2, 3, 4, 5, 6].map(value => ({value, label: String(value)}))} />
          <Choice legend="Equipment" figure={figure} value={draft.equipment} error={errors.equipment} onChange={equipment => set({equipment, liftGoal: null})} options={[
            {value: "gym", label: "Full gym", note: "Barbells, machines, dumbbells", image: "cable-row"},
            {value: "dumbbells", label: "Dumbbells only", note: "Home or small gym", image: "dumbbell-shoulder-press"},
            {value: "none", label: "Nothing", note: "Just your body weight", image: "push-up"}
          ]} />
          {lifts.length > 0 && (
            <>
              <Choice legend="Which lift do you want to improve?" value={draft.liftGoal?.exerciseId ?? null} error={draft.liftGoal ? undefined : errors.liftGoal}
                onChange={exerciseId => set({liftGoal: {exerciseId, target: draft.liftGoal?.target ?? ""}})} options={lifts.map(item => ({value: item.id, label: item.name}))} />
              {lift && (
                <Field label={lift.kind === "bodyweight" ? "Reps in one go" : "Weight for one rep"} unit={lift.kind === "bodyweight" ? "reps" : "kg"} inputMode="decimal"
                  value={draft.liftGoal.target} error={errors.liftGoal} onChange={event => set({liftGoal: {...draft.liftGoal, target: event.target.value}})} />
              )}
            </>
          )}
          {draft.goal === "strength" && lifts.length === 0 && errors.liftGoal && <p className="error">{errors.liftGoal}</p>}
        </>
      )}

      {step === 3 && (
        <Choice legend="Do you have an injury, a heart problem, a pregnancy or any other medical condition?" value={draft.condition} onChange={condition => set({condition, doctorOk: false})} options={[
          {value: false, label: "No"},
          {value: true, label: "Yes", note: "We will not cut calories until a doctor says yes"}
        ]} />
      )}

      <div className="actions">
        <button className="primary">{step === STEPS.length - 1 ? "Make my plan" : "Next"}</button>
        {step > 0
          ? <button type="button" onClick={() => { moved.current = true; setErrors({}); morph(() => setStep(step - 1)); }}>Back</button>
          : onDone && <button type="button" onClick={onDone}>No thanks</button>}
      </div>
      {step === 0 && !initial && (
        <>
          <div className="moved">Used Next Rep before? <Restore className="link" /></div>
          <InstallCard fresh />
        </>
      )}
    </form>
  );
}
