import {useState} from "react";
import {daysBetween} from "../logic/dates.js";
import {showDay, showNumber} from "../format.js";

const W = 340;
const H = 190;
const LEFT = 34;
const RIGHT = 12;
const TOP = 16;
const BOTTOM = 26;

// About three round grid values inside the range.
function ticks(low, high) {
  const step = [0.5, 1, 2, 5, 10, 20, 25, 50, 100].find(size => (high - low) / size <= 4) ?? 200;
  const list = [];
  for (let value = Math.ceil(low / step) * step; value <= high; value += step) list.push(value);
  return list;
}

// `line` is what to read; `dots` are the raw entries behind it.
export default function LineChart({title, line, dots = [], goal = null, unit, tone = "train"}) {
  const [picked, setPicked] = useState(null);
  const start = line[0].date;
  const span = Math.max(1, daysBetween(start, line.at(-1).date));
  const values = [...line, ...dots].map(point => point.value);
  if (goal !== null) values.push(goal);
  const room = Math.max(1, (Math.max(...values) - Math.min(...values)) * 0.12);
  const low = Math.min(...values) - room;
  const high = Math.max(...values) + room;
  const x = date => LEFT + (daysBetween(start, date) / span) * (W - LEFT - RIGHT);
  const y = value => TOP + ((high - value) / (high - low)) * (H - TOP - BOTTOM);
  const last = line.at(-1);
  const point = picked === null ? null : line[picked];

  function pick(event) {
    const box = event.currentTarget.getBoundingClientRect();
    const at = ((event.clientX - box.left) / box.width) * W;
    let best = 0;
    line.forEach((item, index) => {
      if (Math.abs(x(item.date) - at) < Math.abs(x(line[best].date) - at)) best = index;
    });
    setPicked(best);
  }

  function key(event) {
    const move = {ArrowLeft: -1, ArrowRight: 1}[event.key];
    if (!move) return;
    event.preventDefault();
    setPicked(now => Math.min(line.length - 1, Math.max(0, (now ?? line.length - 1) + move)));
  }

  return (
    <figure className="chart" data-tone={tone}>
      <p className="chart-read" aria-live="polite">
        <b>{showNumber((point ?? last).value)} {unit}</b> {showDay((point ?? last).date)}
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title} tabIndex={0} onPointerMove={pick} onPointerDown={pick}
        onPointerLeave={() => setPicked(null)} onKeyDown={key} onBlur={() => setPicked(null)}>
        {ticks(low, high).map(value => (
          <g key={value}>
            <line className="grid" x1={LEFT} x2={W - RIGHT} y1={y(value)} y2={y(value)} />
            <text x={LEFT - 6} y={y(value) + 4} textAnchor="end">{showNumber(value)}</text>
          </g>
        ))}
        {goal !== null && (
          <g>
            <line className="goal" x1={LEFT} x2={W - RIGHT} y1={y(goal)} y2={y(goal)} />
            <text className="goal-text" x={W - RIGHT} y={y(goal) - 5} textAnchor="end">Goal {showNumber(goal)}</text>
          </g>
        )}
        {dots.map(dot => <circle key={dot.date} className="dot" cx={x(dot.date)} cy={y(dot.value)} r="2.5" />)}
        <polygon className="area" points={`${LEFT},${H - BOTTOM} ${line.map(item => `${x(item.date)},${y(item.value)}`).join(" ")} ${x(last.date)},${H - BOTTOM}`} />
        <polyline className="line" pathLength="1" points={line.map(item => `${x(item.date)},${y(item.value)}`).join(" ")} />
        <text x={LEFT} y={H - 8}>{showDay(start)}</text>
        {line.length > 1 && <text x={W - RIGHT} y={H - 8} textAnchor="end">{showDay(last.date)}</text>}
        {point && <line className="cross" x1={x(point.date)} x2={x(point.date)} y1={TOP} y2={H - BOTTOM} />}
        <circle className="end" cx={x((point ?? last).date)} cy={y((point ?? last).value)} r="5" />
      </svg>
      <details>
        <summary>See all numbers</summary>
        <table>
          <thead><tr><th>Day</th><th>{unit}</th></tr></thead>
          <tbody>
            {[...(dots.length ? dots : line)].reverse().map(item => (
              <tr key={item.date}><td>{showDay(item.date)}</td><td>{showNumber(item.value)}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
