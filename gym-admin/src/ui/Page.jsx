import {useEffect, useRef} from "react";
import {back} from "../data/router.js";
import {Icon} from "./Icon.jsx";

export function Page({title, backTo, backText, action, children, className = "", quiet = false}) {
  const heading = useRef(null);
  useEffect(() => {
    if (typeof title === "string") document.title = `${title} | Gym register`;
  }, [title]);
  // Tell a screen reader where a tap has led; the first page of a visit keeps its natural focus.
  useEffect(() => {
    if (!quiet && history.state?.inside && !document.querySelector("dialog[open]")) heading.current?.focus({preventScroll: true});
  }, [quiet]);
  return (
    <div className={`page ${className}`}>
      <header className="page-head">
        {backTo && <button type="button" className="icon-button" aria-label={backText ?? "Wapas"} onClick={() => back(backTo)}><Icon
          name="back" /></button>}
        <h1 ref={heading} tabIndex={-1}>{title}</h1>
        {action}
      </header>
      {children}
    </div>
  );
}
