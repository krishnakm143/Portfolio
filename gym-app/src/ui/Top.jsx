import TabIcon from "./TabIcon.jsx";

// The large title of a screen. A small one takes its place at the top once the page scrolls, where the browser can do that.
export default function Top({title, note, back, children}) {
  return (
    <>
      <div className="bar" aria-hidden="true">{title}</div>
      <header className="top">
        {back && <a className="round" href={back.href} aria-label={back.label}><TabIcon name="back" /></a>}
        <div><h1>{title}</h1>{note && <p>{note}</p>}</div>
        {children}
      </header>
    </>
  );
}
