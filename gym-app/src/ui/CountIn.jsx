import {useEffect, useState} from "react";
import {tick} from "../timer.js";
import {still} from "./morph.js";

const BEAT = 800;
let wanted = false;

// Asked for by the start button, so a reload in the middle of a workout does not count in again.
export function wantCountIn() {
  wanted = !still();
}

export const countsIn = () => wanted;

// 3, 2, 1 over the whole screen. A tap skips it.
export default function CountIn({onDone}) {
  const [left, setLeft] = useState(3);
  useEffect(() => {
    wanted = false;
  }, []);
  useEffect(() => {
    tick(left === 0);
    const id = setTimeout(() => left > 0 ? setLeft(left - 1) : onDone(), left > 0 ? BEAT : BEAT * 0.7);
    return () => clearTimeout(id);
  }, [left, onDone]);
  return (
    <div className="count-in" data-go={left === 0 || undefined} aria-hidden="true" onClick={onDone}>
      <svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="88" /><circle key={left} cx="100" cy="100" r="88" pathLength="1" className="count-in-ring" /></svg>
      <b key={left}>{left || "Go"}</b>
      <small>Tap to skip</small>
    </div>
  );
}
