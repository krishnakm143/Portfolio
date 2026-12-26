import RestTimer from "./RestTimer.jsx";
import TabIcon from "./TabIcon.jsx";

// The floating bar at the bottom. A light behind the current tab slides from one to the next.
export default function Dock({tabs, current}) {
  const at = tabs.findIndex(({path}) => path === current);
  return (
    <footer className="dock">
      <RestTimer />
      <nav aria-label="Main">
        {at >= 0 && <i style={{"--at": at}} aria-hidden="true" />}
        {tabs.map(({path, label}) => (
          <a key={path} href={`#/${path}`} aria-current={path === current ? "page" : undefined}><TabIcon name={path} />{label}</a>
        ))}
      </nav>
    </footer>
  );
}

// The round button beside the bar: start, or go back to a workout that is running.
export function Go({label, running = false, onClick}) {
  return <button type="button" className="go" data-running={running || undefined} aria-label={label} onClick={onClick}><TabIcon name="play" /></button>;
}
