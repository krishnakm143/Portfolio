const SHAPES = {
  back: <path d="M14.5 5.5L8 12l6.5 6.5" />,
  down: <path d="M5.5 9l6.5 6.5L18.5 9" />,
  next: <path d="M9.5 5.5L16 12l-6.5 6.5" />,
  today: <path d="M3 9.5v5M6.5 6.5v11M17.5 6.5v11M21 9.5v5M6.5 12h11" />,
  food: <path d="M3.5 11.5h17a8.5 8.5 0 0 1-17 0zM8 8c0-1.5 1.3-1.5 1.3-3M12.5 8c0-1.5 1.3-1.5 1.3-3" />,
  photo: <><path d="M3.5 8h4l1.5-2.5h6L16.5 8h4v11h-17z" /><circle cx="12" cy="13" r="3.3" /></>,
  settings: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2.2" /><circle cx="9" cy="17" r="2.2" /></>,
  progress: <path d="M3.5 18.5l5.5-6 4 3.5 7.5-9.5M15 6.5h5.5V12" />,
  play: <path d="M8.5 5.5v13L19 12z" fill="currentColor" />,
  up: <path d="M12 19V5.5M6 11.5l6-6 6 6" />,
  fall: <path d="M12 5v13.5M6 12.5l6 6 6-6" />,
  same: <path d="M5 9.5h14M5 14.5h14" />,
  share: <path d="M12 14V3.5M8 7l4-3.5L16 7M7 11H5.5v9.5h13V11H17" />
};

export default function TabIcon({name, size = 24}) {
  return <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{SHAPES[name]}</svg>;
}
