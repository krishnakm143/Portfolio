const SHAPES = {
  back: <path d="M14.5 5.5L8 12l6.5 6.5" />,
  today: <path d="M3 9.5v5M6.5 6.5v11M17.5 6.5v11M21 9.5v5M6.5 12h11" />,
  food: <path d="M3.5 11.500h17a8.5 8.5 0 0 1-17 0zM8 8c0-1.5 1.3-1.5 1.3-3M12.5 8c0-1.5 1.3-1.5 1.3-3" />,
  photo: <><path d="M3.5 8h4l1.5-2.500h6L16.5 8h4v11h-17z" /><circle cx="12" cy="13" r="3.3" /></>,
  settings: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2.2" /><circle cx="9" cy="17" r="2.2" /></>,
  progress: <path d="M3.5 18.500l5.5-6 4 3.5 7.5-9.500M15 6.500h5.500V12" />
};

export default function TabIcon({name}) {
  return <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{SHAPES[name]}</svg>;
}
