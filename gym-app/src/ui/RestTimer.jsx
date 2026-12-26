import {useEffect, useState} from "react";
import {addTime, stopTimer, useTimer} from "../timer.js";
import {clock} from "../format.js";

export default function RestTimer() {
  const timer = useTimer();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!timer) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [timer]);
  if (!timer) return null;
  const left = Math.max(0, Math.ceil((timer.endsAt - now) / 1000));
  const hold = timer.kind === "hold";
  return (
    <div className="timer" data-kind={timer.kind} role="timer" aria-label={hold ? "Hold" : "Rest"}>
      <i style={{transform: `scaleX(${Math.min(1, left / timer.seconds)})`}} />
      <span>{hold ? "Hold karo" : "Rest"}</span>
      <b>{clock(left)}</b>
      {!hold && <button type="button" onClick={() => addTime(30)}>+30 sec</button>}
      <button type="button" onClick={stopTimer}>{hold ? "Roko" : "Skip"}</button>
    </div>
  );
}
