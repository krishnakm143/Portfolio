import {useRef, useState} from "react";
import Dialog from "./Dialog.jsx";
import Disc from "./Disc.jsx";
import {sortAwards} from "../logic/awards.js";
import {showLongDay, showNumber} from "../format.js";

const NEXT = 4;
const share = ({now, need}) => ({"--share": now / need});
const progress = ({now, need}) => `${showNumber(Math.floor(now * 10) / 10)} of ${showNumber(need)}`;

function Face({award, ...rest}) {
  return <Disc tone={award.tone} data-award data-open={award.earnedOn ? undefined : ""} style={share(award)} {...rest}><b>{award.need}</b></Disc>;
}

// A finger turns the plate, and it swings back when let go.
function Turning({award}) {
  const node = useRef(null);
  const held = useRef(null);
  const turn = degrees => node.current.style.setProperty("--turn", `${degrees}deg`);
  const drop = () => {
    held.current = null;
    node.current.removeAttribute("data-held");
    turn(0);
  };
  return (
    <div className="turning" ref={node} onPointerCancel={drop} onPointerUp={drop}
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId);
        held.current = event.clientX;
        node.current.setAttribute("data-held", "");
      }}
      onPointerMove={event => held.current !== null && turn((event.clientX - held.current) * 1.4)}>
      <Face award={award} />
    </div>
  );
}

export function AwardDialog({award, onClose}) {
  return (
    <Dialog title={award.name} onClose={onClose} closable>
      <Turning award={award} />
      <p className="award-text">{award.how}<small>{award.earnedOn ? `Earned on ${showLongDay(award.earnedOn)}` : `${progress(award)} so far`}</small></p>
    </Dialog>
  );
}

// Awards in a row that slides sideways: the earned ones, then what comes next.
export default function Awards({list}) {
  const [open, setOpen] = useState(null);
  const {earned, open: next} = sortAwards(list);
  return (
    <>
      <ul className="awards" tabIndex={0} aria-label="Awards">
        {[...earned, ...next.slice(0, NEXT)].map(award => (
          <li key={award.id}>
            <button type="button" aria-haspopup="dialog" onClick={() => setOpen(award)}>
              <Face award={award} />
              <span>{award.name}<small>{award.earnedOn ? "Earned" : progress(award)}</small></span>
            </button>
          </li>
        ))}
      </ul>
      {open && <AwardDialog award={open} onClose={() => setOpen(null)} />}
    </>
  );
}

// Plates won in the workout that just ended.
export function NewAwards({list}) {
  if (!list.length) return null;
  return (
    <section className="card won">
      <h2>{list.length === 1 ? "New award" : `${list.length} new awards`}</h2>
      <ul>{list.map((award, index) => <li key={award.id}><Face award={award} data-spin="" /><span style={{"--n": index}}>{award.name}</span></li>)}</ul>
    </section>
  );
}
