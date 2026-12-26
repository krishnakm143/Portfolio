import {useWide} from "../ui/useWide.js";

// Laptop: list and record side by side. Phone: one at a time.
export function Split({list, detail, hint}) {
  const wide = useWide();
  if (!wide) return detail ?? list;
  return (
    <div className="split">
      <div className="split-list">{list}</div>
      <div className="split-detail">{detail ?? <p className="split-hint">{hint}</p>}</div>
    </div>
  );
}
