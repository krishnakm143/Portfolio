import {Button} from "./Button.jsx";

export const PAGE_SIZE = 50;

export function Pager({page, total, onPage}) {
  if (total <= PAGE_SIZE && page === 1) return null;
  const from = (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(page * PAGE_SIZE, total);
  return (
    <nav className="pager" aria-label="List ke panne">
      <Button onClick={() => onPage(page - 1)} disabled={page === 1}>Pichhle</Button>
      <p>{from} se {to}, kul {total}</p>
      <Button onClick={() => onPage(page + 1)} disabled={to >= total}>Agle</Button>
    </nav>
  );
}
