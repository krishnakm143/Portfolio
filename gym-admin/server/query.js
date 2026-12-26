import {isDay} from "../shared/dates.js";
import {invalid} from "./http.js";

export const PAGE = 50;

export function offsetOf(query) {
  const text = query.get("offset") || "0";
  if (!/^\d{1,7}$/.test(text)) throw invalid({offset: "offset is not valid."});
  return Number(text);
}

export function choiceOf(query, name, values, fallback) {
  const value = query.get(name) || fallback;
  if (value !== fallback && !values.includes(value)) throw invalid({[name]: "Pick one from the list."});
  return value;
}

export function dayOf(query, name) {
  const value = query.get(name);
  if (!value) return null;
  if (!isDay(value)) throw invalid({[name]: "Pick a valid date."});
  return value;
}
