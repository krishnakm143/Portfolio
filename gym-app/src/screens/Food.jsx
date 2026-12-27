import {useEffect, useMemo, useRef, useState} from "react";
import Field from "../ui/Field.jsx";
import Ring from "../ui/Ring.jsx";
import TabIcon from "../ui/TabIcon.jsx";
import {addDays} from "../logic/dates.js";
import {FOODS, searchFoods} from "../logic/foods.js";
import {dayGoals} from "../logic/nutrition.js";
import {num} from "../logic/validate.js";
import {showDay, showNumber, signed} from "../format.js";
import {newId, update} from "../store.js";

const FEW = 12;

// The day's totals stay in sight while adding food further down.
function Totals({rings, items}) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!window.IntersectionObserver) return;
    const watch = new IntersectionObserver(([entry]) => setShow(!entry.isIntersecting && entry.boundingClientRect.top < 0));
    watch.observe(rings.current);
    return () => watch.disconnect();
  }, [rings]);
  return (
    <div className="totals" data-show={show || undefined} aria-hidden="true">
      {items.map(({now, goal, unit}) => (
        <p key={unit}><b>{showNumber(now)}</b> of {showNumber(goal)} {unit}<i><i style={{transform: `scaleX(${Math.min(1, goal ? now / goal : 0)})`}} /></i></p>
      ))}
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
  const [all, setAll] = useState(false);
  const rings = useRef(null);
  const entries = state.food[day] ?? [];
  const goal = dayGoals(state);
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

  const eaten = {};
  for (const {name} of entries) eaten[name] = (eaten[name] ?? 0) + 1;
  const short = all || query.trim() ? list : list.slice(0, FEW);

  return (
    <>
      <header className="top">
        <div><h1>Food</h1><p>{day === today ? "Today" : showDay(day)}</p></div>
        <div className="day-pick">
          <button type="button" className="round" aria-label="Previous day" onClick={() => setDay(addDays(day, -1))}><TabIcon name="back" size={20} /></button>
          <button type="button" className="round" aria-label="Next day" disabled={day >= today} onClick={() => setDay(addDays(day, 1))}><TabIcon name="next" size={20} /></button>
        </div>
      </header>
      <Totals rings={rings} items={[{now: sum("kcal"), goal: goal.kcal, unit: "kcal"}, {now: sum("protein"), goal: goal.protein, unit: "g protein"}]} />
      <div className="rings" ref={rings}>
        <Ring show={showNumber} tone="kcal" label="Calories" now={sum("kcal")} goal={goal.kcal} unit="kcal" />
        <Ring show={showNumber} tone="protein" label="Protein" now={sum("protein")} goal={goal.protein} unit="g" />
      </div>
      {last && <p className="note">Target changed by {signed(last.delta)} kcal on {showDay(last.date)}. {last.why}</p>}
      {goal.note && <p className="note">{goal.note}</p>}
      <p className="hidden" role="status">{said}</p>

      {grouped.length > 0 && (
        <section className="card">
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

      <section className="card">
        <h2>Add food</h2>
        <Field label="Search food" type="search" value={query} onChange={event => setQuery(event.target.value)} />
        <ul className="foods">
          {short.map(food => (
            <li key={food.id}>
              <button type="button" onClick={() => add(food)}>
                <span>{food.name}<small>{food.portion}: {food.kcal} kcal, {food.protein} g protein</small></span>
                {eaten[food.name] > 0 && <b className="times" key={eaten[food.name]}><span className="hidden">Eaten </span>× {eaten[food.name]}</b>}
                <i aria-hidden="true">+</i>
              </button>
            </li>
          ))}
        </ul>
        {short.length < list.length && <button type="button" onClick={() => setAll(true)}>Show all {list.length} foods</button>}
        {list.length === 0 && <p className="hint">"{query}" is not in the list. Add it yourself below.</p>}
        <Custom onAdd={add} />
      </section>
    </>
  );
}
