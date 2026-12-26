import TabIcon from "./TabIcon.jsx";
import {trends} from "../logic/trends.js";
import {showNumber, signed} from "../format.js";

const kg = value => `${showNumber(Math.round(value))} kg`;
const LINES = {
  workouts: {title: "Workouts a week", show: showNumber},
  strength: {title: "Strength", show: value => `${signed(value)}%`, note: "How your best sets changed"},
  lifted: {title: "Lifted per workout", show: kg},
  protein: {title: "Protein a day", show: value => `${showNumber(Math.round(value))} g`},
  weight: {title: "Body weight", show: value => `${showNumber(value)} kg`}
};
const WAYS = {1: ["up", "Up"], [-1]: ["fall", "Down"], 0: ["same", "Same"]};

export default function Trends({state, today}) {
  const {wait, list} = trends(state, today);
  return (
    <section className="card">
      <h2>Trends</h2>
      {wait > 0 ? <p className="hint">After five weeks of training you see here if you are getting better. {wait === 1 ? "1 day" : `${wait} days`} to go.</p> : (
        <>
          <p className="hint">Your last 4 weeks against the 4 weeks before</p>
          <ul className="trends">
            {list.map(({id, now, before, way, good}) => {
              const {title, show, note} = LINES[id];
              const [icon, word] = WAYS[way];
              return (
                <li key={id} data-good={good ?? undefined}>
                  <i><TabIcon name={icon} size={20} /><span className="hidden">{word}</span></i>
                  <p>{title}<b>{show(now)}</b><small>{note ?? `Before: ${show(before)}`}</small></p>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
