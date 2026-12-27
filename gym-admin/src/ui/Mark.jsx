import {STATUS_NAMES} from "../logic/words.js";

const TONES = {active: "green", ending: "yellow", ended: "red", none: "grey", archived: "grey", open: "blue", joined: "green", lost: "grey"};

// A small gym plate in the status colour, always next to the word.
export function Mark({status, names = STATUS_NAMES, children}) {
  return <span className="mark"><i className={`plate plate-${TONES[status]}`} aria-hidden="true" />{children ?? names[status]}</span>;
}
