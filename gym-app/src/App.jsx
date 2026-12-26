import {useCallback, useEffect, useState} from "react";
import {update, useSaveFailed, useStore, useToday} from "./store.js";
import {reviewCalories} from "./logic/nutrition.js";
import {reviewPlan, tunePlan} from "./logic/tune.js";
import {useTimerEnd} from "./timer.js";
import {endHold} from "./workout.js";
import Setup from "./screens/Setup.jsx";
import Today from "./screens/Today.jsx";
import Food from "./screens/Food.jsx";
import Photos from "./screens/Photos.jsx";
import Progress from "./screens/Progress.jsx";
import Settings from "./screens/Settings.jsx";
import RestTimer from "./ui/RestTimer.jsx";
import {morph} from "./ui/morph.js";
import TabIcon from "./ui/TabIcon.jsx";

const TABS = [
  {path: "today", label: "Today", Screen: Today},
  {path: "food", label: "Food", Screen: Food},
  {path: "photo", label: "Photo", Screen: Photos},
  {path: "progress", label: "Progress", Screen: Progress}
];

function useRoute() {
  const read = () => location.hash.replace(/^#\/?/, "") || "today";
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const change = () => {
      morph(() => {
        setRoute(read());
        window.scrollTo(0, 0);
      });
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

  // Once a week the plan improves itself from the workouts that were logged.
  useEffect(() => {
    if (state.profile && reviewPlan(state, today)) update(now => tunePlan(now, today));
  }, [state, today]);

  useTimerEnd(useCallback(timer => {
    if (timer.kind === "hold") endHold(timer);
  }, []));

  if (!state.profile) return <main><Setup today={today} /></main>;

  const tab = TABS.find(item => item.path === route);
  const Screen = tab?.Screen ?? (route === "settings" ? Settings : Today);
  return (
    <div className="app" data-tab={tab?.path}>
      {saveFailed && <p className="banner" role="alert">Your data is not being saved. Free up space on your phone, or take a backup in Settings.</p>}
      <main key={route} className="page"><Screen state={state} today={today} /></main>
      <footer className="dock">
        {!(state.active && Screen === Today) && <RestTimer />}
        <nav aria-label="Main">
          {TABS.map(({path, label}) => (
            <a key={path} href={`#/${path}`} aria-current={path === (tab?.path ?? (Screen === Today ? "today" : "")) ? "page" : undefined}><TabIcon name={path} />{label}</a>
          ))}
        </nav>
      </footer>
    </div>
  );
}
