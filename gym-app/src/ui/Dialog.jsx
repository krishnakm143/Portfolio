import {useCallback, useEffect, useId, useRef, useState} from "react";
import {still} from "./morph.js";

const AWAY = 220;
const FAR = 90;

// A sheet from the bottom. Its top can be pulled down with a finger to close it.
export default function Dialog({title, onClose, closable = false, children}) {
  const ref = useRef(null);
  const id = useId();
  const pull = useRef(null);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const dialog = ref.current;
    const before = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      before?.focus?.();
    };
  }, []);
  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(onClose, AWAY);
    return () => clearTimeout(timer);
  }, [leaving, onClose]);

  const leave = useCallback(() => still() ? onClose() : setLeaving(true), [onClose]);
  const move = by => { ref.current.style.translate = by ? `0 ${by}px` : ""; };

  function grab(event) {
    if (event.target.closest("button")) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pull.current = {from: event.clientY, by: 0, at: event.timeStamp, speed: 0};
  }
  function drag(event) {
    const now = pull.current;
    if (!now) return;
    const by = Math.max(0, event.clientY - now.from);
    Object.assign(now, {speed: (by - now.by) / Math.max(1, event.timeStamp - now.at), by, at: event.timeStamp});
    move(by);
  }
  function drop(event) {
    const now = pull.current;
    pull.current = null;
    if (!now) return;
    if (event.type === "pointerup" && (now.by > FAR || (now.by > 12 && now.speed > 0.5))) leave();
    else move(0);
  }

  return (
    <dialog ref={ref} className="dialog" aria-labelledby={id} data-leaving={leaving || undefined} onCancel={event => { event.preventDefault(); leave(); }}
      onClick={event => { if (event.target === ref.current) leave(); }}>
      <div className="dialog-body">
        <header onPointerDown={grab} onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop}>
          <h2 id={id}>{title}</h2>
          {closable && <button type="button" className="round" aria-label="Close" onClick={leave}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>}
        </header>
        {children}
      </div>
    </dialog>
  );
}
