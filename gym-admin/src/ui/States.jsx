import {Button} from "./Button.jsx";

export function Loading({rows = 5, label = "Aa raha hai"}) {
  return (
    <div className="loading" role="status">
      <span className="sr-only">{label}</span>
      {Array.from({length: rows}, (_, index) => (
        <div key={index} className="loading-row" aria-hidden="true"><i /><b /><b /></div>
      ))}
    </div>
  );
}

export function LoadError({error, retry, children}) {
  return (
    <div className="state" role="alert">
      <p className="state-title">{error.code === "offline" ? "Internet nahi chal raha." : "Yeh page nahi khul paya."}</p>
      <p>{error.code === "offline" ? "Net aate hi yeh apne aap khul jayega." : error.message}</p>
      <div className="buttons"><Button onClick={retry}>Phir koshish karein</Button>{children}</div>
    </div>
  );
}

export function Empty({title, children}) {
  return <div className="state"><p className="state-title">{title}</p>{children}</div>;
}
