import {exercise} from "./logic/exercises.js";
import {getState, update} from "./store.js";
import {startTimer, stopTimer} from "./timer.js";

export function changeItem(itemIndex, change) {
  update(state => state.active ? {
    ...state,
    active: {...state.active, items: state.active.items.map((item, index) => index === itemIndex ? change(item) : item)}
  } : state);
}

export function changeSet(itemIndex, setIndex, change) {
  changeItem(itemIndex, item => ({...item, sets: item.sets.map((set, index) => index === setIndex ? {...set, ...change} : set)}));
}

export function completeSet(itemIndex, setIndex) {
  const item = getState().active?.items[itemIndex];
  if (!item?.sets[setIndex]) return;
  changeSet(itemIndex, setIndex, {done: true});
  const more = getState().active.items.some(other => other.sets.some(set => !set.done));
  if (more) startTimer(item.rest);
  else stopTimer();
}

export function changeWeight(itemIndex, direction) {
  changeItem(itemIndex, item => {
    const {kind, step} = exercise(item.exerciseId);
    const least = {barbell: 20, dumbbell: 2.5}[kind] ?? 0;
    // Barbell lifts go up in 5 for legs, but the plates allow a finer change by hand.
    const by = kind === "barbell" ? 2.5 : step;
    const now = (item.sets.find(set => !set.done) ?? item.sets.at(-1)).weight;
    const weight = Math.max(least, now + by * direction);
    // Sets already done keep the weight they were done with.
    return {...item, sets: item.sets.map(set => set.done ? set : {...set, weight})};
  });
}
