import {useEffect, useId, useLayoutEffect, useRef, useState} from "react";
import {createPortal} from "react-dom";
import {Button} from "./Button.jsx";
import {Icon} from "./Icon.jsx";

export function Dialog({title, onClose, dirty = false, closable = true, className = "", children}) {
  const ref = useRef(null);
  const id = useId();
  const [asking, setAsking] = useState(false);

  useLayoutEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement;
    dialog.showModal();
    (dialog.querySelector("[data-first]") ?? dialog.querySelector("h2")).focus();
    return () => {
      dialog.close();
      // The row that opened this may be gone after a save; the page heading is the next best place.
      const target = opener?.isConnected && opener !== document.body ? opener : document.querySelector("main h1");
      requestAnimationFrame(() => (target?.isConnected ? target : document.querySelector("main h1"))?.focus({preventScroll: true}));
    };
  }, []);

  useEffect(() => { if (!dirty) setAsking(false); }, [dirty]);

  function tryClose() {
    if (!closable) return;
    if (dirty) setAsking(true);
    else onClose();
  }

  return createPortal(
    <dialog ref={ref} className={`dialog ${className}`} aria-labelledby={id}
      onCancel={event => { event.preventDefault(); if (event.target === ref.current) tryClose(); }}
      onKeyDown={event => { if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); tryClose(); } }}
      onClose={() => {
        // A second back gesture closes a dialog even when the page says no; bring the typed text back.
        if (!ref.current || ref.current.open) return;
        if (closable && !dirty) onClose();
        else { ref.current.showModal(); setAsking(closable); }
      }}
      onPointerDown={event => { if (event.target === ref.current) tryClose(); }}>
      <div className="dialog-body">
        <header className="dialog-head">
          <h2 id={id} tabIndex={-1}>{title}</h2>
          {closable && <button type="button" className="icon-button" aria-label="Band karein" onClick={tryClose}><Icon name="close" /></button>}
        </header>
        {asking && (
          <div className="ask" role="alert">
            <p>Jo likha hai woh save nahi hua.</p>
            <div className="buttons">
              <Button onClick={() => setAsking(false)}>Likhte rahein</Button>
              <Button look="danger" onClick={onClose}>Likha hua hatayein</Button>
            </div>
          </div>
        )}
        {children}
      </div>
    </dialog>,
    document.body
  );
}
