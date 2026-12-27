import {useState} from "react";
import Disc from "./Disc.jsx";
import SessionSheet from "./SessionSheet.jsx";
import TabIcon from "./TabIcon.jsx";
import {addDays, weekStart} from "../logic/dates.js";
import {sessionFacts} from "../logic/muscles.js";
import {showDay, showMonth} from "../format.js";

const LETTERS = ["M", "T", "W", "T", "F", "S", "S"];
const FEW = 3;
const monthOf = key => key.slice(0, 7);

// A month with a plate on every day of training, and the workouts themselves below.
export default function History({sessions, today}) {
  const [month, setMonth] = useState(monthOf(today));
  const [open, setOpen] = useState(null);
  const [all, setAll] = useState(false);
  const first = `${month}-01`;
  const start = weekStart(first);
  const after = monthOf(addDays(first, 32));
  const weeks = Math.ceil((Math.round((Date.parse(`${after}-01`) - Date.parse(start)) / 86_400_000)) / 7);
  const days = Array.from({length: weeks * 7}, (_, i) => addDays(start, i));
  const inMonth = sessions.filter(({date}) => monthOf(date) === month);
  const list = [...sessions].reverse();
  return (
    <section className="card">
      <div className="month">
        <h2>{showMonth(first)}</h2>
        <button type="button" className="round" aria-label="Previous month" disabled={!sessions.length || monthOf(sessions[0].date) >= month} onClick={() => setMonth(monthOf(addDays(first, -1)))}><TabIcon name="back" size={20} /></button>
        <button type="button" className="round" aria-label="Next month" disabled={month >= monthOf(today)} onClick={() => setMonth(after)}><TabIcon name="next" size={20} /></button>
      </div>
      <p className="hint" aria-live="polite">{inMonth.length} {inMonth.length === 1 ? "workout" : "workouts"}</p>
      <div className="calendar" key={month}>
        {LETTERS.map((letter, i) => <span key={i} className="letter" aria-hidden="true">{letter}</span>)}
        {days.map((date, i) => {
          if (monthOf(date) !== month) return <span key={date} />;
          const session = inMonth.findLast(item => item.date === date);
          const number = Number(date.slice(8));
          return session
            ? <button key={date} type="button" aria-haspopup="dialog" aria-label={`${showDay(date)}, ${session.dayName}`} onClick={() => setOpen(session)}><Disc style={{"--n": i}}>{number}</Disc></button>
            : <span key={date} data-today={date === today || undefined}>{number}</span>;
        })}
      </div>
      {list.length > 0 && (
        <>
          <h3>Workouts</h3>
          <ul className="moves pick">
            {list.slice(0, all ? undefined : FEW).map(session => {
              const {minutes, sets} = sessionFacts(session);
              return (
                <li key={session.id}>
                  <button type="button" aria-haspopup="dialog" onClick={() => setOpen(session)}>
                    <Disc />
                    <span><b>{session.dayName}</b><small>{sets} {sets === 1 ? "set" : "sets"}{minutes !== null && `, ${minutes} min`}</small></span>
                    <small>{showDay(session.date)}</small>
                    <TabIcon name="next" size={18} />
                  </button>
                </li>
              );
            })}
          </ul>
          {list.length > FEW && !all && <button type="button" onClick={() => setAll(true)}>Show all {list.length} workouts</button>}
        </>
      )}
      {open && <SessionSheet session={open} sessions={sessions} onClose={() => setOpen(null)} />}
    </section>
  );
}
