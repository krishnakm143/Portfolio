const PATHS = {
  // A clipboard list, two people, a speech mark with a question, a note, three lines.
  today: "M7 4h10v3H7zM5 5.5H4v15h16v-15h-1M8 12h8M8 16h5",
  members: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-3.6 2.8-6 6.5-6s6.5 2.4 6.5 6M16 4.5a3.5 3.5 0 0 1 0 6.3M18 14.5c2.2.8 3.5 2.8 3.5 5.5",
  enquiry: "M4 4h16v13h-8l-5 4v-4H4zM9.8 8.6a2.2 2.2 0 1 1 3 2c-.6.3-.8.6-.8 1.2M12 14.2v.1",
  money: "M3 6h18v12H3zM12 14.8a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6zM6 9v.1M18 15v.1",
  more: "M4 7h16M4 12h16M4 17h16",
  back: "M14.5 5l-7 7 7 7",
  close: "M6 6l12 12M18 6L6 18",
  next: "M9.5 5l7 7-7 7",
  search: "M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5L20.5 20.5",
  tick: "M4.5 12.5l5 5 10-11",
  call: "M5 4h4l1.6 4.4-2.2 1.7a12 12 0 0 0 5.5 5.5l1.7-2.2L20 15v4c0 .8-.6 1.3-1.4 1.2C11 19.400 4.600 13 3.800 5.400 3.700 4.600 4.200 4 5 4z"
};

export function Icon({name, size = 24}) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={PATHS[name]} />
    </svg>
  );
}
