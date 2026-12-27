import {useCallback} from "react";
import {go, useRoute} from "./router.js";

// Search and filters live in the address, so going back brings the same list.
export function useFilters(base) {
  const {path, query} = useRoute();
  const setFilters = useCallback(changes => {
    const next = new URLSearchParams(location.search);
    if (!("page" in changes)) next.delete("page");
    for (const [key, value] of Object.entries(changes)) {
      if (value && value !== "all" && !(key === "page" && value === 1)) next.set(key, value);
      else next.delete(key);
    }
    const text = next.toString();
    // On the phone a search is always on the list page itself; beside an open record it keeps the record.
    go(`${location.pathname.startsWith(base) ? location.pathname : base}${text ? `?${text}` : ""}`, {replace: !("page" in changes)});
  }, [base]);
  return {path, query, page: Number(query.get("page")) || 1, setFilters, search: query.toString() ? `?${query}` : ""};
}
