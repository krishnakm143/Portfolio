import {useEffect, useRef, useState} from "react";
import {Icon} from "./Icon.jsx";

export function Search({value, onSearch, label, placeholder}) {
  const [text, setText] = useState(value);
  const sent = useRef(value);

  // Another way of changing the search (back button, "Filter hatayein") also changes the box.
  useEffect(() => {
    if (value !== sent.current) {
      sent.current = value;
      setText(value);
    }
  }, [value]);

  useEffect(() => {
    if (text.trim() === sent.current) return undefined;
    const timer = setTimeout(() => {
      sent.current = text.trim();
      onSearch(text.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [text, onSearch]);

  return (
    <div className="search">
      <Icon name="search" size={20} />
      <input type="search" aria-label={label} placeholder={placeholder} value={text} autoComplete="off" autoCorrect="off" spellCheck="false"
        enterKeyHint="search" onChange={event => setText(event.target.value)} />
    </div>
  );
}
