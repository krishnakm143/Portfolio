import {useMemo, useState} from "react";
import Field from "../ui/Field.jsx";
import {addDays} from "../logic/dates.js";
import {FOODS, searchFoods} from "../logic/foods.js";
import {targets} from "../logic/nutrition.js";
import {num} from "../logic/validate.js";
import {showDay, showNumber, signed} from "../format.js";
import {newId, update} from "../store.js";

function Meter({label, now, goal, unit}) {
  const left = goal - now;
  return (
    <div className="meter">
      <p><span>{label}</span> <b>{showNumber(now)}</b> / {showNumber(goal)} {unit}</p>
      <div className="track"><i data-over={left < 0 || undefined} style={{width: `${Math.min(100, (now / goal) * 100)}%`}} /></div>
      <small>{left >= 0 ? `${showNumber(left)} ${unit} left` : `${showNumber(-left)} ${unit} over`}</small>
    </div>
  );
}

function Custom({onAdd}) {
  const [draft, setDraft] = useState({name: "", kcal: "", protein: ""});
  const [errors, setErrors] = useState({});
  const set = field => event => setDraft({...draft, [field]: event.target.value});
  function save(event) {
    event.preventDefault();
    const kcal = num(draft.kcal);
    const protein = draft.protein.trim() ? num(draft.protein) : 0;
    const found = {};
    if (!draft.name.trim()) found.name = "Enter the name of the food.";
    if (kcal === null || kcal < 0 || kcal > 5000) found.kcal = "Enter 0 to 5000.";
    if (protein === null || protein < 0 || protein > 300) found.protein = "Enter 0 to 300.";
    setErrors(found);
    if (Object.keys(found).length) return;
    onAdd({name: draft.name.trim().slice(0, 60), kcal: Math.round(kcal), protein: Math.round(protein)});
    setDraft({name: "", kcal: "", protein: ""});
  }
  return (
    <details className="fold">
      <summary>Not in the list? Add it yourself</summary>
      <form onSubmit={save} noValidate>
        <Field label="Name" value={draft.name} error={errors.name} onChange={set("name")} />
        <div className="pair">
          <Field label="Calories" unit="kcal" inputMode="decimal" value={draft.kcal} error={errors.kcal} onChange={set("kcal")} />
          <Field label="Protein" unit="g" inputMode="decimal" value={draft.protein} error={errors.protein} onChange={set("protein")} />
        </div>
        <button>Add food</button>
      </form>
    </details>
  );
}

export default function Food({state, today}) {
  const [day, setDay] = useState(today);
  const [query, setQuery] = useState("");
  const [said, setSaid] = useState("");
  const entries = state.food[day] ?? [];
  const kg = state.weights.at(-1)?.kg ?? state.profile.startKg;
  const goal = targets(state.profile, kg);
  const kcalGoal = state.calories.kcal || goal.kcal;
  const sum = field => entries.reduce((total, item) => total + item[field], 0);
  const last = state.calories.history.at(-1);

  // Foods this person eats often come first.
  const list = useMemo(() => {
    if (query.trim()) return searchFoods(query);
    const counts = {};
    for (const items of Object.values(state.food)) for (const {name} of items) counts[name] = (counts[name] ?? 0) + 1;
    return [...FOODS].sort((a, b) => (counts[b.name] ?? 0) - (counts[a.name] ?? 0));
  }, [query, state.food]);

  function add({name, kcal, protein}) {
    update(now => ({...now, food: {...now.food, [day]: [...(now.food[day] ?? []), {id: newId(), name, kcal, protein}]}}));
    setSaid(`${name} added`);
  }
  function remove(ids, name) {
    const id = ids.at(-1);
    update(now => ({...now, food: {...now.food, [day]: now.food[day].filter(item => item.id !== id)}}));
    setSaid(`${name} removed`);
  }

  const grouped = Object.values(entries.reduce((map, item) => {
    const key = `${item.name}|${item.kcal}|${item.protein}`;
    (map[key] ??= {...item, ids: []}).ids.push(item.id);
    return map;
  }, {}));

  return (
    <>
      <header className="top">
        <h1>Food</h1>
        <div className="day-pick">
          <button type="button" className="step" aria-label="Previous day" onClick={() => setDay(addDays(day, -1))}>‹</button>
          <b>{day === today ? "Today" : showDay(day)}</b>
          <button type="button" className="step" aria-label="Next day" disabled={day >= today} onClick={() => setDay(addDays(day, 1))}>›</button>
        </div>
      </header>
      <div className="meters">
        <Meter label="Calories" now={sum("kcal")} goal={kcalGoal} unit="kcal" />
        <Meter label="Protein" now={sum("protein")} goal={goal.protein} unit="g" />
      </div>
      {last && <p className="note">Target changed by {signed(last.delta)} kcal on {showDay(last.date)}. {last.why}</p>}
      {goal.note && <p className="note">{goal.note}</p>}
      <p className="hidden" role="status">{said}</p>

      {grouped.length > 0 && (
        <section>
          <h2>What you ate</h2>
          <ul className="foods eaten">
            {grouped.map(({ids, name, kcal, protein}) => (
              <li key={ids[0]}>
                <span>{name}{ids.length > 1 && <b> × {ids.length}</b>}<small>{showNumber(kcal * ids.length)} kcal, {showNumber(protein * ids.length)} g protein</small></span>
                <button type="button" className="step" aria-label={`Remove one ${name}`} onClick={() => remove(ids, name)}>−</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2>Add</h2>
        <Field label="Search food" type="search" value={query} onChange={event => setQuery(event.target.value)} />
        <ul className="foods">
          {list.map(food => (
            <li key={food.id}>
              <button type="button" onClick={() => add(food)}>
                <span>{food.name}<small>{food.portion}: {food.kcal} kcal, {food.protein} g protein</small></span>
                <i aria-hidden="true">+</i>
              </button>
            </li>
          ))}
        </ul>
        {list.length === 0 && <p className="hint">"{query}" is not in the list. Add it yourself below.</p>}
        <Custom onAdd={add} />
      </section>
    </>
  );
}
