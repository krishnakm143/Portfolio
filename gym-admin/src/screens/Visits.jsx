import {addDays, showDate} from "../../shared/dates.js";

// Sixty days as in the paper register: one box a day, filled when they came.
export function Visits({visits, today}) {
  const came = new Set(visits);
  const boxes = Array.from({length: 60}, (_, index) => addDays(today, index - 59));
  return (
    <section className="history">
      <h2>Haazri</h2>
      <p className="none">{visits.length ? `Pichhle 60 din mein ${visits.length} baar aaye. Aakhri baar ${showDate(visits[0])}.` : "Pichhle 60 din mein nahi aaye."}</p>
      {visits.length > 0 && <div className="visit-boxes" aria-hidden="true">{boxes.map(day => <i key={day} data-came={came.has(day) || undefined}
        title={showDate(day)} />)}</div>}
    </section>
  );
}
