import {useCallback, useEffect, useState} from "react";
import {update, useSaveFailed, useStore, useToday} from "./store.js";
import {reviewCalories} from "./logic/nutrition.js";
import {useTimerEnd} from "./timer.js";
import {completeSet} from "./workout.js";
import Setup from "./screens/Setup.jsx";
import Today from "./screens/Today.jsx";
import Food from "./screens/Food.jsx";
import Photos from "./screens/Photos.jsx";
import Progress from "./screens/Progress.jsx";
import Settings from "./screens/Settings.jsx";
import RestTimer from "./ui/RestTimer.jsx";

const TABS = [
  {path: "aaj", label: "Aaj", Screen: Today},
  {path: "khana", label: "Khana", Screen: Food},
  {path: "photo", label: "Photo", Screen: Photos},
  {path: "progress", label: "Progress", Screen: Progress}
];

function useRoute() {
  const read = () => location.hash.replace(/^#\/?/, "") || "aaj";
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const change = () => {
      setRoute(read());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  return route;
}

export default function App() {
  const state = useStore();
  const today = useToday();
  const route = useRoute();
  const saveFailed = useSaveFailed();

  useEffect(() => {
    if (!state.profile) return;
    const review = reviewCalories(state, today);
    if (!review) return;
    const {kcal, delta, why} = review;
    update(now => ({...now, calories: {kcal, setOn: today, history: [...now.calories.history, {date: today, kcal, delta, why}]}}));
  }, [state, today]);

  useTimerEnd(useCallback(timer => {
    if (timer.kind === "hold") completeSet(timer.itemIndex, timer.setIndex);
  }, []));

  if (!state.profile) return <main><Setup today={today} /></main>;

  const tab = TABS.find(item => item.path === route);
  const Screen = tab?.Screen ?? (route === "settings" ? Settings : Today);
  return (
    <div className="app">
      {saveFailed && <p className="banner" role="alert">Data save nahi ho raha. Phone mein jagah khaali karo, ya Settings se backup le lo.</p>}
      <main><Screen state={state} today={today} /></main>
      <div className="dock">
        <RestTimer />
        <nav aria-label="Main">
          {TABS.map(({path, label}) => (
            <a key={path} href={`#/${path}`} aria-current={path === (tab?.path ?? (Screen === Today ? "aaj" : "")) ? "page" : undefined}>{label}</a>
          ))}
        </nav>
      </div>
    </div>
  );
}
