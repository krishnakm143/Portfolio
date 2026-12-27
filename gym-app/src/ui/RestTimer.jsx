import {addTime, stopTimer, useLeft, useTimer} from "../timer.js";
import {clock} from "../format.js";

// The timer on the bottom bar, for every screen but the workout itself.
export default function RestTimer() {
  const timer = useTimer();
  const left = useLeft();
  if (!timer) return null;
  const hold = timer.kind === "hold";
  return (
    <div className="timer" data-kind={timer.kind} role="timer" aria-label={hold ? "Hold" : "Rest"}>
      <i style={{transform: `scaleX(${Math.min(1, left / timer.seconds)})`}} />
      <span>{hold ? "Hold" : "Rest"}</span>
      <b>{clock(left)}</b>
      {!hold && <button type="button" onClick={() => addTime(30)}>+30 sec</button>}
      <button type="button" onClick={stopTimer}>{hold ? "Stop" : "Skip"}</button>
    </div>
  );
}
