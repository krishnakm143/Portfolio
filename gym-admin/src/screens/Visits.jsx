import {addDays, showDate} from "../../shared/dates.js";

// Sixty days as in the paper register: one box a day, filled when they came.
export function Visits({visits, today}) {
  const came = new Set(visits);
  const boxes = Array.from({length: 60}, (_, index) => addDays(today, index - 59));
  return (
    <section className="history">
      <h2>Attendance</h2>
      <p className="none">{visits.length ? `Came ${visits.length} ${visits.length === 1 ? "time" : "times"} in the last 60 days. Last visit ${showDate(visits[0])}.` : "Has not come in the last 60 days."}</p>
      {visits.length > 0 && <div className="visit-boxes" aria-hidden="true">{boxes.map(day => <i key={day} data-came={came.has(day) || undefined}
        title={showDate(day)} />)}</div>}
    </section>
  );
}
