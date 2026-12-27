// @vitest-environment jsdom
import {afterEach, beforeEach, expect, test, vi} from "vitest";
import {act, cleanup, fireEvent, render, screen, waitFor, within} from "@testing-library/react";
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
  click("End workout");
  click("Save and finish");
  expect(screen.getByRole("heading", {name: "Workout done"})).toBeTruthy();
  // The number counts up.
  await waitFor(() => expect(screen.getByText("sets").nextSibling.textContent).toBe(String(first.sets.length)), {timeout: 3000});
  expect(screen.getByRole("heading", {name: "2 new awards"})).toBeTruthy();
  expect(location.hash).toBe("#/today");
  expect(screen.getByRole("heading", {name: "Muscles you trained"})).toBeTruthy();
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

const jump = seconds => { for (let i = 0; i < seconds * 4; i += 1) act(() => vi.advanceTimersByTime(250)); };
const plan = (...items) => act(() => store.update(now => ({...now, active: {...now.active, items: items.map(([exerciseId, sets, reps, weight = null]) => (
  {exerciseId, target: {weight, reps, sets}, rest: 60, sets: Array.from({length: sets}, () => ({weight, reps, done: false}))}))}})));

test("a break shows the time, the set just done and what comes next, then goes there by itself", async () => {
  await open();
  setUp();
  click("Start workout");
  plan(["bench-press", 1, 8, 60], ["barbell-row", 2, 10, 40]);
  vi.useFakeTimers({toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"]});
  try {
    click("More weight");
    click("Set 1 done");
    expect(screen.getAllByRole("timer")).toHaveLength(1);
    expect(screen.getByRole("timer").textContent).toMatch(/^1:00/);
    expect(screen.getByText("Set 1 of 2, 40 kg × 10")).toBeTruthy();
    click("+30 sec");
    expect(screen.getByRole("timer").textContent).toMatch(/^1:30/);
    expect(store.getState().active.items[0].sets[0]).toMatchObject({done: true, weight: 62.5, reps: 8});
    jump(91);
    expect(screen.queryByRole("timer")).toBeNull();
    expect(screen.getByRole("heading", {level: 1, name: "Barbell Row"})).toBeTruthy();
  } finally {
    vi.useRealTimers();
  }
});

test("a hold starts after five seconds to get ready, and an early stop saves the seconds held", async () => {
  await open();
  setUp();
  click("Start workout");
  plan(["plank", 3, 30], ["barbell-row", 2, 10, 40]);
  const sets = () => store.getState().active.items[0].sets;
  vi.useFakeTimers({toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"]});
  try {
    click("Start set 1");
    expect(screen.getByRole("timer", {name: "Get ready"}).textContent).toMatch(/^5/);
    click("Cancel");
    expect(sets()[0].done).toBe(false);
    click("Start set 1");
    jump(5.5);
    expect(screen.getByRole("timer", {name: "Hold"})).toBeTruthy();
    jump(30);
    expect(sets()[0]).toMatchObject({done: true, reps: 30});
    click("Start now");
    click("Start set 2");
    jump(17);
    click("Stop and save");
    expect(sets()[1]).toMatchObject({done: true, reps: 12});
  } finally {
    vi.useRealTimers();
  }
});

test("a hold for each side runs twice before the set counts", async () => {
  await open();
  setUp();
  click("Start workout");
  plan(["side-plank", 2, 10]);
  vi.useFakeTimers({toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"]});
  try {
    click("Start set 1");
    jump(15.5);
    expect(store.getState().active.items[0].sets[0].done).toBe(false);
    expect(screen.getByText("Switch sides")).toBeTruthy();
    jump(15.5);
    expect(store.getState().active.items[0].sets[0].done).toBe(true);
    click("Start now");
    click("Start set 2");
    jump(8);
    expect(screen.getByRole("button", {name: "Cancel"})).toBeTruthy();
    jump(4);
    click("Stop this side");
    jump(12.5);
    expect(store.getState().active.items[0].sets[1]).toMatchObject({done: true, reps: 7});
  } finally {
    vi.useRealTimers();
  }
});

test("the timer of a break moves to the bottom bar on other screens", async () => {
  await open();
  setUp();
  click("Start workout");
  fireEvent.click(screen.getByRole("button", {name: /^Set 1,/}));
  act(() => { location.hash = "#/food"; window.dispatchEvent(new HashChangeEvent("hashchange")); });
  expect(within(screen.getByRole("timer")).getByRole("button", {name: "Skip"})).toBeTruthy();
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

test("the person can choose who shows the exercises", async () => {
  await open();
  setUp();
  const pictures = () => [...document.querySelectorAll("img")].map(image => image.getAttribute("src")).filter(src => src.startsWith("/moves/"));
  expect(pictures().length).toBeGreaterThan(3);
  expect(pictures().every(src => src.startsWith("/moves/man/"))).toBe(true);
  act(() => { location.hash = "#/settings"; window.dispatchEvent(new HashChangeEvent("hashchange")); });
  const choice = within(screen.getByRole("group", {name: "Who shows you the exercises"}));
  expect(choice.getByRole("radio", {name: "Male"}).checked).toBe(true);
  fireEvent.click(choice.getByRole("radio", {name: "Female"}));
  expect(store.getState().settings.figure).toBe("woman");
  act(() => { location.hash = "#/today"; window.dispatchEvent(new HashChangeEvent("hashchange")); });
  expect(pictures().length).toBeGreaterThan(3);
  expect(pictures().every(src => src.startsWith("/moves/woman/"))).toBe(true);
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

test("a running workout can be left for another screen and found again", async () => {
  await open();
  setUp();
  click("Start workout");
  expect(location.hash).toBe("#/workout");
  expect(screen.queryByRole("navigation")).toBeNull();
  click(/^Back to Today/);
  expect(screen.getByText(/^0 of \d+ sets done$/)).toBeTruthy();
  fireEvent.click(screen.getByRole("link", {name: "Food"}));
  await screen.findByRole("heading", {name: "Food", level: 1});
  click("Back to workout");
  expect(screen.getByRole("heading", {level: 1, name: exercise(store.getState().active.items[0].exerciseId).name})).toBeTruthy();
});

test("the address of a workout that is over leads to Today", async () => {
  await open();
  setUp();
  cleanup();
  location.hash = "#/workout";
  await open();
  expect(screen.getByRole("heading", {level: 1, name: "Today"})).toBeTruthy();
  expect(screen.getByRole("button", {name: "Start workout"})).toBeTruthy();
});

test("the back button of the phone goes back one screen", async () => {
  await open();
  setUp();
  fireEvent.click(screen.getByRole("link", {name: "Food"}));
  await screen.findByRole("heading", {name: "Food", level: 1});
  act(() => history.back());
  await screen.findByRole("heading", {name: "Today", level: 1});
});

test("a new phone can start from a backup", async () => {
  await open();
  setUp();
  const {makeBackup} = await import("../src/backup.js");
  const file = new File([await makeBackup("2026-12-26")], "backup.json", {type: "application/json"});
  cleanup();
  localStorage.clear();
  await open();
  expect(store.getState().profile).toBeNull();
  fireEvent.change(screen.getByLabelText("Restore backup"), {target: {files: [file]}});
  fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", {name: "Restore backup"}));
  await screen.findByRole("heading", {name: "Today", level: 1});
  expect(store.getState().profile.startKg).toBe(72.5);
});

test("an iPhone gets the steps for the Home Screen before anything is typed in, and can put them away", async () => {
  const [vendor, touch] = [vi.spyOn(navigator, "vendor", "get").mockReturnValue("Apple Computer, Inc."), Object.getOwnPropertyDescriptor(navigator, "maxTouchPoints")];
  Object.defineProperty(navigator, "maxTouchPoints", {value: 5, configurable: true});
  try {
    await open();
    expect(screen.getByRole("heading", {name: "Put Next Rep on your Home Screen"})).toBeTruthy();
    click("Not now");
    expect(screen.queryByRole("heading", {name: "Put Next Rep on your Home Screen"})).toBeNull();
  } finally {
    vendor.mockRestore();
    if (touch) Object.defineProperty(navigator, "maxTouchPoints", touch);
    else delete navigator.maxTouchPoints;
  }
});

test("a browser that can install the app gets a button", async () => {
  await open();
  setUp();
  const question = Object.assign(new Event("beforeinstallprompt"), {prompt: vi.fn().mockResolvedValue({outcome: "accepted"})});
  act(() => window.dispatchEvent(question));
  click("Install app");
  await waitFor(() => expect(screen.queryByRole("button", {name: "Install app"})).toBeNull());
  expect(question.prompt).toHaveBeenCalledOnce();
});

test("past workouts and awards open from Progress", async () => {
  await open();
  setUp();
  click("Start workout");
  fireEvent.click(screen.getByRole("button", {name: /^Set 1,/}));
  click("End workout");
  click("Save and finish");
  fireEvent.click(screen.getByRole("link", {name: "Progress"}));
  await screen.findByRole("heading", {name: "Awards"});
  click(/^1First workout/);
  expect(within(screen.getByRole("dialog")).getByText("Finish your first workout.")).toBeTruthy();
  click("Close");
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  fireEvent.click(within(screen.getByRole("heading", {name: "Workouts"}).parentElement).getByRole("button", {name: /^Upper A1 set/}));
  expect(within(screen.getByRole("dialog")).getByText("minute")).toBeTruthy();
});
