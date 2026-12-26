import Count from "./Count.jsx";

// A round meter: how much of the goal is done.
export default function Ring({label, now, goal, unit, show, tone}) {
  const left = goal - now;
  return (
    <div className="card ring" data-tone={tone} data-over={left < 0 || undefined}>
      <div className="ring-face">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r="52" />
          <circle cx="60" cy="60" r="52" pathLength="1" className="ring-done" data-empty={now > 0 ? undefined : ""} style={{"--share": Math.min(1, goal ? now / goal : 0)}} />
        </svg>
        <p><b><Count value={now} show={show} /></b><span> of {show(goal)} {unit}</span></p>
      </div>
      <h2>{label}</h2>
      <small>{left >= 0 ? `${show(left)} ${unit} left` : `${show(-left)} ${unit} over`}</small>
    </div>
  );
}
