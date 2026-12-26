import {createContext, useCallback, useContext, useEffect, useRef, useState} from "react";
import {useRoute} from "../data/router.js";
import {Icon} from "./Icon.jsx";

const Notice = createContext(() => {});
export const useNotice = () => useContext(Notice);

export function NoticeProvider({children}) {
  const [notice, setNotice] = useState(null);
  const [held, setHeld] = useState(false);
  const count = useRef(0);
  const say = useCallback((text, action) => setNotice({text, action, id: ++count.current, at: Date.now()}), []);
  const {path} = useRoute();

  // A message belongs to the page it appeared on. The one that comes with a page change is new, so it stays.
  useEffect(() => setNotice(now => (now && Date.now() - now.at > 1000 ? null : now)), [path]);

  useEffect(() => {
    if (!notice || held) return undefined;
    const timer = setTimeout(() => setNotice(null), notice.action ? 14000 : 7000);
    return () => clearTimeout(timer);
  }, [notice, held]);

  return (
    <Notice value={say}>
      {children}
      <div className="notice-place" role={notice ? "region" : undefined} aria-label={notice ? "Sandesh" : undefined}
        onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)}
        onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
        <div role="status">{notice && <p key={notice.id} className="notice-text">{notice.text}</p>}</div>
        {notice?.action && (notice.action.href
          ? <a className="notice-action" href={notice.action.href} target="_blank" rel="noopener noreferrer"
            onClick={() => setNotice(null)}>{notice.action.text}</a>
          : <button type="button" className="notice-action" onClick={() => { setNotice(null); setHeld(false); notice.action.run(); }}>{notice.action.text}</button>)}
        {notice && <button type="button" className="notice-close" aria-label="Sandesh hatayein"
          onClick={() => { setNotice(null); setHeld(false); }}><Icon name="close" size={20} /></button>}
      </div>
    </Notice>
  );
}
