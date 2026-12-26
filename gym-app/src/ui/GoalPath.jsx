import {showNumber, UNITS} from "../format.js";

// The way from the start to the goal, and how far this person is.
export default function GoalPath({from, now, to, unit}) {
  const share = Math.min(1, Math.max(0, (now - from) / (to - from)));
  const show = value => `${showNumber(value)} ${UNITS[unit]}`;
  return (
    <div className="path" role="img" aria-label={`Start ${show(from)}, now ${show(now)}, goal ${show(to)}`} style={{"--share": share}}>
      {now !== from && <b className="path-now">{show(now)}</b>}
      <div className="path-line"><i /></div>
      <p><span>{show(from)}<small>Start</small></span><span>{show(to)}<small>Goal</small></span></p>
    </div>
  );
}
