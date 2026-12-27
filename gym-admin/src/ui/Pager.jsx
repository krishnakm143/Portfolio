import {Button} from "./Button.jsx";

export const PAGE_SIZE = 50;

export function Pager({page, total, onPage}) {
  if (total <= PAGE_SIZE && page === 1) return null;
  const from = (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(page * PAGE_SIZE, total);
  return (
    <nav className="pager" aria-label="List pages">
      <Button onClick={() => onPage(page - 1)} disabled={page === 1}>Previous</Button>
      <p>{from} to {to} of {total}</p>
      <Button onClick={() => onPage(page + 1)} disabled={to >= total}>Next</Button>
    </nav>
  );
}
