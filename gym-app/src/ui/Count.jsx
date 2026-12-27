import {useLayoutEffect, useRef} from "react";
import {showNumber} from "../format.js";
import {still} from "./morph.js";

const LONG = 900;

// A number that counts up to its value, and from the old value to a new one.
export default function Count({value, show = showNumber}) {
  const node = useRef(null);
  const before = useRef(0);
  useLayoutEffect(() => {
    const from = before.current;
    before.current = value;
    if (from === value || still() || !window.matchMedia) return;
    const text = node.current.firstChild;
    const start = performance.now();
    const whole = Number.isInteger(value);
    const draw = now => {
      const share = Math.min(1, Math.max(0, (now - start) / LONG));
      const at = from + (value - from) * (1 - (1 - share) ** 4);
      text.nodeValue = show(share === 1 ? value : whole ? Math.round(at) : at);
      if (share < 1) id = requestAnimationFrame(draw);
    };
    let id = 0;
    draw(start);
    return () => cancelAnimationFrame(id);
  }, [value, show]);
  return <span ref={node}>{show(value)}</span>;
}
