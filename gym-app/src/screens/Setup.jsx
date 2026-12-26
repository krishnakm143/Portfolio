import {useEffect, useRef, useState} from "react";
import Field, {Choice} from "../ui/Field.jsx";
import {checkProfile, num} from "../logic/validate.js";
import {buildPlan, canBeLiftGoal} from "../logic/plan.js";
import {exercise} from "../logic/exercises.js";
import {targets} from "../logic/nutrition.js";
import {eta} from "../logic/goal.js";
import {showLongDay, showNumber} from "../format.js";
import {update, EMPTY} from "../store.js";

const START = {
  goal: null, age: "", sex: null, heightCm: "", startKg: "", goalKg: "", activity: null, experience: null,
  daysPerWeek: null, equipment: null, condition: false, doctorOk: false, liftGoal: null
};

const STEPS = [
  {title: "Kya chahiye tumhe?", fields: ["goal"]},
  {title: "Apne baare mein batao", fields: ["age", "sex", "heightCm", "startKg", "goalKg", "activity"]},
  {title: "Training kaisi hogi?", fields: ["experience", "daysPerWeek", "equipment", "liftGoal"]},
  {title: "Sehat ka ek sawaal", fields: ["condition"]}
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
      <button type="button" className="link" onClick={() => setFeet(!feet)}>{feet ? "cm mein likho" : "feet mein likho"}</button>
    </div>
  );
}

function Summary({profile, plan, today, onStart, onBack}) {
  const {kcal, protein, note} = targets(profile, profile.startKg);
  const guess = eta({...EMPTY, profile, plan, weights: [{date: today, kg: profile.startKg}]}, today);
  const heading = useRef(null);
  useEffect(() => {
    heading.current.focus();
  }, []);
  return (
    <div className="setup">
      <h1 ref={heading} tabIndex={-1}>Tumhara plan taiyaar hai</h1>
      <dl className="facts">
        <div><dt>Roz ki calories</dt><dd>{showNumber(kcal)}</dd></div>
        <div><dt>Roz ka protein</dt><dd>{protein} g</dd></div>
        <div><dt>Hafte mein workout</dt><dd>{plan.days.length === profile.daysPerWeek ? plan.days.length : profile.daysPerWeek}</dd></div>
      </dl>
      {guess.date && <p className="lead">Is plan se goal andaazan <b>{showLongDay(guess.date)}</b> tak. Jaise-jaise tum log karoge, ye date sahi hoti jayegi.</p>}
      {note && <p className="note">{note}</p>}
      <ol className="days">
        {plan.days.map((day, index) => (
          <li key={index}>
            <h2>{day.name}</h2>
            <p>{day.items.map(item => exercise(item.exerciseId).name).join(", ")}</p>
          </li>
        ))}
      </ol>
      <div className="actions">
        <button type="button" className="primary" onClick={onStart}>Pehla workout dekho</button>
        <button type="button" onClick={onBack}>Jawab badlo</button>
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
      return setStep(wrong);
    }
    setErrors({});
    if (step < STEPS.length - 1) return setStep(step + 1);
    const profile = {...checked.profile, createdOn: initial?.createdOn ?? today};
    setReady({profile, plan: buildPlan(profile)});
  }

  function start() {
    const {profile, plan} = ready;
    const {kcal} = targets(profile, profile.startKg);
    update(state => ({
      ...state,
      profile,
      plan,
      nextDay: 0,
      active: null,
      weights: [...state.weights.filter(item => item.date !== today), {date: today, kg: profile.startKg}],
      calories: {kcal, setOn: today, history: state.calories.history}
    }));
    location.hash = "#/aaj";
    onDone?.();
  }

  if (ready) return <Summary {...ready} today={today} onStart={start} onBack={() => { setReady(null); setStep(0); }} />;

  const lifts = draft.goal === "strength" && step === 2 ? liftChoices(draft) : [];
  const lift = lifts.find(item => item.id === draft.liftGoal?.exerciseId);

  return (
    <form className="setup" ref={form} onSubmit={next} noValidate>
      <p className="steps">Step {step + 1} / {STEPS.length}</p>
      <h1 tabIndex={-1}>{STEPS[step].title}</h1>

      {step === 0 && (
        <Choice legend="Goal" value={draft.goal} error={errors.goal} onChange={goal => set({goal, liftGoal: null, goalKg: ""})} options={[
          {value: "fat_loss", label: "Fat loss", note: "Weight kam karna, taakat bachate hue"},
          {value: "muscle", label: "Muscle", note: "Size aur weight badhana"},
          {value: "strength", label: "Strength", note: "Zyada bhaari uthana"}
        ]} />
      )}

      {step === 1 && (
        <>
          <Field label="Age" unit="saal" inputMode="numeric" value={draft.age} error={errors.age} onChange={event => set({age: event.target.value})} />
          <Choice legend="Calories ke hisaab ke liye" value={draft.sex} error={errors.sex} columns={3} onChange={sex => set({sex})} options={[
            {value: "male", label: "Male"}, {value: "female", label: "Female"}, {value: "skip", label: "Nahi batana"}
          ]} />
          <Height value={draft.heightCm} error={errors.heightCm} onChange={heightCm => set({heightCm})} />
          <Field label="Abhi ka weight" unit="kg" inputMode="decimal" value={draft.startKg} error={errors.startKg} onChange={event => set({startKg: event.target.value})} />
          {draft.goal !== "strength" && (
            <Field label="Kitne weight tak jaana hai" unit="kg" inputMode="decimal" value={draft.goalKg} error={errors.goalKg} onChange={event => set({goalKg: event.target.value})} />
          )}
          <Choice legend="Din bhar ka kaam" value={draft.activity} error={errors.activity} onChange={activity => set({activity})} options={[
            {value: "sitting", label: "Zyada baithna", note: "Office, padhai, driving"},
            {value: "standing", label: "Khade rehna aur chalna", note: "Dukaan, teaching, ghar ka kaam"},
            {value: "moving", label: "Mehnat ka kaam", note: "Delivery, construction, kheti"}
          ]} />
        </>
      )}

      {step === 2 && (
        <>
          <Choice legend="Gym ka experience" value={draft.experience} error={errors.experience} onChange={experience => set({experience})} options={[
            {value: "new", label: "Naya hoon", note: "6 mahine se kam"},
            {value: "some", label: "Thoda experience", note: "6 mahine se 2 saal"},
            {value: "regular", label: "Purana khiladi", note: "2 saal se zyada"}
          ]} />
          <Choice legend="Hafte mein kitne din" value={draft.daysPerWeek} error={errors.daysPerWeek} columns={5} onChange={daysPerWeek => set({daysPerWeek})}
            options={[2, 3, 4, 5, 6].map(value => ({value, label: String(value)}))} />
          <Choice legend="Kya saaman hai" value={draft.equipment} error={errors.equipment} onChange={equipment => set({equipment, liftGoal: null})} options={[
            {value: "gym", label: "Poora gym", note: "Barbell, machines, dumbbells"},
            {value: "dumbbells", label: "Sirf dumbbells", note: "Ghar ya chhota gym"},
            {value: "none", label: "Kuch nahi", note: "Apne body weight se"}
          ]} />
          {lifts.length > 0 && (
            <>
              <Choice legend="Kis lift mein aage badhna hai" value={draft.liftGoal?.exerciseId ?? null} error={draft.liftGoal ? undefined : errors.liftGoal}
                onChange={exerciseId => set({liftGoal: {exerciseId, target: draft.liftGoal?.target ?? ""}})} options={lifts.map(item => ({value: item.id, label: item.name}))} />
              {lift && (
                <Field label={lift.kind === "bodyweight" ? "Ek baar mein kitne reps" : "Ek rep mein kitna weight"} unit={lift.kind === "bodyweight" ? "reps" : "kg"} inputMode="decimal"
                  value={draft.liftGoal.target} error={errors.liftGoal} onChange={event => set({liftGoal: {...draft.liftGoal, target: event.target.value}})} />
              )}
            </>
          )}
          {draft.goal === "strength" && lifts.length === 0 && errors.liftGoal && <p className="error">{errors.liftGoal}</p>}
        </>
      )}

      {step === 3 && (
        <Choice legend="Koi injury, dil ki problem, pregnancy, ya koi aur medical condition hai?" value={draft.condition} onChange={condition => set({condition, doctorOk: false})} options={[
          {value: false, label: "Nahi"},
          {value: true, label: "Haan", note: "Calories kam nahi karenge jab tak doctor haan na bole"}
        ]} />
      )}

      <div className="actions">
        <button className="primary">{step === STEPS.length - 1 ? "Plan banao" : "Aage"}</button>
        {step > 0
          ? <button type="button" onClick={() => { moved.current = true; setErrors({}); setStep(step - 1); }}>Peeche</button>
          : onDone && <button type="button" onClick={onDone}>Rehne do</button>}
      </div>
    </form>
  );
}
