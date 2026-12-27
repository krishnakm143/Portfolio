import Count from "./Count.jsx";
import {liftedIn, sessionFacts} from "../logic/muscles.js";

// What one workout came to, in big numbers.
export default function Facts({session}) {
  const {minutes, sets, reps} = sessionFacts(session);
  const lifted = Math.round(liftedIn(session));
  return (
    <dl className="facts">
      {minutes !== null && <div data-tone="train"><dt>{minutes === 1 ? "minute" : "minutes"}</dt><dd><Count value={minutes} /></dd></div>}
      {lifted > 0 && <div data-tone="body"><dt>kg lifted</dt><dd><Count value={lifted} /></dd></div>}
      <div data-tone="done"><dt>{sets === 1 ? "set" : "sets"}</dt><dd><Count value={sets} /></dd></div>
      {reps > 0 && <div data-tone="protein"><dt>{reps === 1 ? "rep" : "reps"}</dt><dd><Count value={reps} /></dd></div>}
    </dl>
  );
}
