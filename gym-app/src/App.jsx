import {useCallback, useEffect, useState} from "react";
import {update, useSaveFailed, useStore, useToday} from "./store.js";
import {reviewCalories} from "./logic/nutrition.js";
import {reviewPlan, tunePlan} from "./logic/tune.js";
import {go, useRoute} from "./route.js";
import {useTimerEnd} from "./timer.js";
import {endHold} from "./workout.js";
import Setup from "./screens/Setup.jsx";
import Today from "./screens/Today.jsx";
import Workout from "./screens/Workout.jsx";
import Food from "./screens/Food.jsx";
import Photos from "./screens/Photos.jsx";
import Progress from "./screens/Progress.jsx";
import Settings from "./screens/Settings.jsx";
import Dock, {Go} from "./ui/Dock.jsx";

const TABS = [{path: "today", label: "Today"}, {path: "food", label: "Food"}, {path: "photo", label: "Photo"}, {path: "progress", label: "Progress"}];
const SCREENS = {today: Today, workout: Workout, food: Food, photo: Photos, progress: Progress, settings: Settings};
// How long the cards of the first screen take to come in.
const ARRIVAL = 1500;

export default function App() {
  const state = useStore();
  const today = useToday();
  const path = useRoute();
  const saveFailed = useSaveFailed();
  const [arriving, setArriving] = useState(true);

  useEffect(() => {
    const id = setTimeout(() => setArriving(false), ARRIVAL);
    return () => clearTimeout(id);
  }, []);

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

  // Opening the app in the middle of a workout goes on with it.
  const wanted = path || (state.active ? "workout" : "today");
  const route = !SCREENS[wanted] || (wanted === "workout" && !state.active) ? "today" : wanted;
  const Screen = SCREENS[route];
  return (
    <div className="app" data-screen={route} data-arriving={arriving || undefined}>
      {saveFailed && <p className="banner" role="alert">Your data is not being saved. Free up space on your phone, or take a backup in Settings.</p>}
      <main key={route} className="page"><Screen state={state} today={today} /></main>
      {route !== "workout" && <Dock tabs={TABS} current={route} />}
      {state.active && route !== "workout" && route !== "today" && <Go label="Back to workout" running onClick={() => go("workout")} />}
    </div>
  );
}
