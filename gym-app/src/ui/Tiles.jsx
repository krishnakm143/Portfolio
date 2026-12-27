import Count from "./Count.jsx";
import {addDays, weekStart} from "../logic/dates.js";
import {liftedIn} from "../logic/muscles.js";
import {dayGoals} from "../logic/nutrition.js";
import {trend} from "../logic/goal.js";
import {showNumber} from "../format.js";

function Tile({href, tone, title, value, unit, children}) {
  return (
    <a className="card tile" href={href} data-tone={tone}>
      <h2>{title}</h2>
      <p><b><Count value={value} /></b> <span>{unit}</span></p>
      {children}
    </a>
  );
}

const Bar = ({share}) => <i className="meter" aria-hidden="true"><i style={{transform: `scaleX(${Math.min(1, share)})`}} /></i>;

// The line of the last weeks, without numbers. The number is beside it.
function Spark({values}) {
  if (values.length < 2) return <small>Log it 2 or 3 times a week</small>;
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const points = values.map((value, i) => [2 + 136 * i / (values.length - 1), 32 - 26 * (high === low ? 0.5 : (value - low) / (high - low))]);
  const [x, y] = points.at(-1);
  return (
    <svg className="spark" viewBox="0 0 144 38" aria-hidden="true">
      <polyline pathLength="1" points={points.map(point => point.join()).join(" ")} />
      <circle cx={x} cy={y} r="4" />
    </svg>
  );
}

function Columns({values}) {
  const most = Math.max(1, ...values);
  return <span className="columns" aria-hidden="true">{values.map((value, i) => <i key={i} data-empty={value ? undefined : ""} style={{"--share": value / most, "--n": i}} />)}</span>;
}

// Today and this week at a glance. Every tile leads to the screen behind it.
export default function Tiles({state, today}) {
  const eaten = state.food[today] ?? [];
  const sum = field => eaten.reduce((total, item) => total + item[field], 0);
  const goal = dayGoals(state);
  const {points} = trend(state.weights, today);
  const monday = weekStart(today);
  const lifted = Array.from({length: 7}, (_, i) => state.sessions.filter(({date}) => date === addDays(monday, i)).reduce((kg, session) => kg + liftedIn(session), 0));
  const recent = points.filter(({date}) => date > addDays(today, -42)).map(({kg}) => kg);
  return (
    <div className="tiles">
      <Tile href="#/food" tone="kcal" title="Calories" value={sum("kcal")} unit={`of ${showNumber(goal.kcal)} kcal`}><Bar share={sum("kcal") / goal.kcal} /></Tile>
      <Tile href="#/food" tone="protein" title="Protein" value={sum("protein")} unit={`of ${showNumber(goal.protein)} g`}><Bar share={sum("protein") / goal.protein} /></Tile>
      <Tile href="#/progress" tone="body" title="Body weight" value={state.weights.at(-1)?.kg ?? state.profile.startKg} unit="kg"><Spark values={recent} /></Tile>
      <Tile href="#/progress" tone="train" title="Lifted this week" value={Math.round(lifted.reduce((a, b) => a + b, 0))} unit="kg"><Columns values={lifted} /></Tile>
    </div>
  );
}
