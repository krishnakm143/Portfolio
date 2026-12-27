import {useEffect, useRef, useState} from "react";
import {readDraft, writeDraft} from "./drafts.js";

// Which "What happened?" form is open for a person. Kept in storage, so it is still there
// when the phone comes back from the call, even if the browser reloaded the page.
export function useContact(key, place) {
  const openKey = `open:${key}`;
  const [via, setVia] = useState(() => readDraft(openKey));
  const justOpened = useRef(false);

  function open(next) {
    justOpened.current = true;
    setVia(next);
    writeDraft(openKey, next);
  }

  function close() {
    setVia(null);
    writeDraft(openKey, null);
    writeDraft(`contact:${key}:${via}`, null);
    place.current?.querySelector("a, button")?.focus({preventScroll: true});
  }

  useEffect(() => {
    if (!via || !justOpened.current) return;
    justOpened.current = false;
    place.current?.querySelector(".contact-form")?.scrollIntoView({block: "nearest"});
    if (via === "note") place.current?.querySelector(".contact-form")?.focus({preventScroll: true});
  }, [via, place]);

  return {via, open, close, form: {via, draft: `contact:${key}:${via}`, onClose: close}};
}
