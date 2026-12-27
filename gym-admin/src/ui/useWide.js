import {useSyncExternalStore} from "react";

const query = window.matchMedia("(min-width: 1080px)");
const subscribe = listener => {
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
};

export const useWide = () => useSyncExternalStore(subscribe, () => query.matches);
