import {clock} from "../format.js";

// A ring that empties with the time.
export default function Countdown({label, left, seconds, note, children}) {
  return (
    <div className="countdown">
      {children}
      <svg viewBox="0 0 200 200" aria-hidden="true">
        <circle cx="100" cy="100" r="93" />
        <circle cx="100" cy="100" r="93" pathLength="1" className="countdown-left" style={{strokeDashoffset: 1 - Math.min(1, left / seconds)}} />
      </svg>
      <p role="timer" aria-label={label}><b>{clock(left)}</b><span>{note ?? label}</span></p>
    </div>
  );
}
