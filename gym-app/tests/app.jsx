// @vitest-environment jsdom
import {afterEach, beforeEach, expect, test, vi} from "vitest";
import {act, cleanup, fireEvent, render, screen, within} from "@testing-library/react";
import {exercise} from "../src/logic/exercises.js";

let App;
let store;

async function open() {
  vi.resetModules();
  store = await import("../src/store.js");
  App = (await import("../src/App.jsx")).default;
  return render(<App />);
}

beforeEach(() => {
  localStorage.clear();
  location.hash = "";
});
afterEach(cleanup);

const click = name => fireEvent.click(screen.getByRole("button", {name}));
const pick = name => fireEvent.click(screen.getByRole("radio", {name}));
const type = (name, value) => fireEvent.change(screen.getByLabelText(name), {target: {value}});

function setUp() {
  pick(/^Muscle/);
  click("Next");
  type("Age", "28");
  pick("Male");
  type("Height, feet", "5");
  type("inch", "9");
  type("Weight now", "72,5");
  type("Goal weight", "78");
  pick(/Mostly sitting/);
  click("Next");
  pick(/Some experience/);
  pick("4");
  pick(/Full gym/);
  click("Next");
  click("Make my plan");
  click("See first workout");
}

test("setup asks for missing answers and keeps what was typed", async () => {
  await open();
  click("Next");
  expect(screen.getAllByRole("radio", {name: /Fat loss/})[0].getAttribute("aria-invalid")).toBe("true");
  pick(/^Muscle/);
  click("Next");
  type("Age", "28");
  click("Next");
  expect(screen.getByLabelText("Age").value).toBe("28");
  expect(screen.getByLabelText("Weight now").getAttribute("aria-invalid")).toBe("true");
});

test("setup to a finished workout, with the next weight and a reload in between", async () => {
  const view = await open();
  setUp();
  expect(store.getState().profile).toMatchObject({goal: "muscle", startKg: 72.5, heightCm: 175, daysPerWeek: 4});
  click("Start workout");

  const first = store.getState().active.items[0];
  fireEvent.click(screen.getByRole("button", {name: /^Set 1,/}));
  expect(store.getState().active.items[0].sets[0].done).toBe(true);
  expect(screen.getByRole("timer")).toBeTruthy();

  view.unmount();
  await open();
  expect(screen.getByRole("button", {name: /^Set 1,.*done/})).toBeTruthy();
  expect(screen.getByRole("timer")).toBeTruthy();

  for (let index = 1; index < first.sets.length; index += 1) fireEvent.click(screen.getByRole("button", {name: new RegExp(`^Set ${index + 1},`)}));
  click("End here");
  click("Save and finish");
  expect(screen.getByRole("heading", {name: "Today's workout is done"})).toBeTruthy();
  const {step, name} = exercise(first.exerciseId);
  expect(screen.getByText(name, {exact: false}).closest("li").textContent).toContain(String(first.target.weight + step));
  expect(store.getState().sessions).toHaveLength(1);
});

test("fewer reps can be entered after a set", async () => {
  await open();
  setUp();
  click("Start workout");
  fireEvent.click(screen.getByRole("button", {name: /^Set 1,/}));
  const {reps} = store.getState().active.items[0].target;
  click("One less");
  click("One less");
  expect(store.getState().active.items[0].sets[0]).toMatchObject({done: true, reps: reps - 2});
});

test("food is added, counted and taken off", async () => {
  await open();
  setUp();
  act(() => { location.hash = "#/food"; window.dispatchEvent(new HashChangeEvent("hashchange")); });
  const add = screen.getAllByRole("button", {name: /roti/})[0];
  fireEvent.click(add);
  fireEvent.click(add);
  expect(Object.values(store.getState().food)[0]).toHaveLength(2);
  fireEvent.click(within(screen.getByRole("heading", {name: "What you ate"}).closest("section")).getByRole("button"));
  expect(Object.values(store.getState().food)[0]).toHaveLength(1);
});

test("a wrong backup file changes nothing", async () => {
  await open();
  setUp();
  const before = localStorage.getItem("next-rep");
  act(() => { location.hash = "#/settings"; window.dispatchEvent(new HashChangeEvent("hashchange")); });
  for (const text of ["not json", "{}", JSON.stringify({app: "next-rep", version: 1, state: {profile: 5}, photos: []})]) {
    fireEvent.change(screen.getByLabelText("Restore backup"), {target: {files: [new File([text], "x.json")]}});
    expect(await screen.findByRole("alert")).toBeTruthy();
  }
  expect(localStorage.getItem("next-rep")).toBe(before);
});

test("the camera screen opens, and falls back to the gallery without a camera", async () => {
  await open();
  setUp();
  act(() => { location.hash = "#/photo"; window.dispatchEvent(new HashChangeEvent("hashchange")); });
  click("Take your first photos");
  expect(screen.getByRole("heading", {name: "Front photo"})).toBeTruthy();
  expect(await screen.findByText(/The camera did not open/)).toBeTruthy();
  expect(screen.getByLabelText("Pick from gallery")).toBeTruthy();
  click("Stop check-in");
  expect(store.getState().checkins).toHaveLength(0);
});

test("a swapped exercise gets its own reps, not those of the old one", async () => {
  await open();
  setUp();
  act(() => store.update(now => ({...now, nextDay: 1})));
  click("Start workout");
  const index = store.getState().active.items.findIndex(item => exercise(item.exerciseId).kind === "timed");
  const old = store.getState().active.items[index];
  click(new RegExp(exercise(old.exerciseId).name));
  click(/Change exercise/);
  const counted = within(screen.getByRole("dialog")).getAllByRole("radio").find(radio => /Crunch|Leg Raise/.test(radio.closest("label").textContent));
  fireEvent.click(counted);
  click(/Change for good/);
  const item = store.getState().active.items[index];
  expect(exercise(item.exerciseId).kind).not.toBe("timed");
  expect(item.target.reps).toBeLessThan(20);
  expect(store.getState().plan.days[1].items.find(({exerciseId}) => exerciseId === item.exerciseId).reps).toBeLessThan(20);
});

test("a goal that turns out unsafe is explained straight away", async () => {
  await open();
  pick(/^Fat loss/);
  click("Next");
  type("Age", "25");
  pick("Female");
  type("Height, feet", "5");
  type("inch", "7");
  type("Weight now", "50");
  type("Goal weight", "49");
  pick(/Mostly sitting/);
  click("Next");
  // Either the goal weight or the goal itself is refused, with a reason on screen.
  expect(screen.getAllByText(/lower|light/).length).toBeGreaterThan(0);
  expect(document.querySelector("[aria-invalid]")).toBeTruthy();
});
