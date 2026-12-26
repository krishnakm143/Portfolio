import {Button} from "./Button.jsx";

export function Loading({rows = 5, label = "Loading"}) {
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
      <p className="state-title">{error.code === "offline" ? "No internet." : "This page could not be opened."}</p>
      <p>{error.code === "offline" ? "It will open on its own when you are back online." : error.message}</p>
      <div className="buttons"><Button onClick={retry}>Try again</Button>{children}</div>
    </div>
  );
}

export function Empty({title, children}) {
  return <div className="state"><p className="state-title">{title}</p>{children}</div>;
}
