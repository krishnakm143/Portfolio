import {fireEvent, render, screen, waitFor, within} from "@testing-library/react";
import {beforeEach, describe, expect, it, vi} from "vitest";
import App from "./App";
import {jobs, person, projects} from "./content";
import {STOPS} from "./tour/path";

beforeEach(() => {
  window.matchMedia = q => ({matches: q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}});
  window.ResizeObserver = class { observe() {} disconnect() {} };
  vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("offline"))));
});

describe("App without WebGL", () => {
  it("shows the name, every job and project, and the resume", async () => {
    render(<App />);
    expect(screen.getByRole("heading", {level: 1}).textContent.trim()).toBe(person.name);
    for (const p of projects) expect(document.getElementById(p.id)).toBeTruthy();
    for (const j of jobs) expect(screen.getAllByText(j.role).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link", {name: "Download resume"})[0].getAttribute("href")).toBe(person.resume);
    expect(document.documentElement.classList.contains("has-house")).toBe(false);
    expect(document.documentElement.classList.contains("no-house")).toBe(true);
  });

  it("gives every stop on the page a camera pose", () => {
    render(<App />);
    const keys = [...document.querySelectorAll("[data-stop]")].map(el => el.dataset.stop);
    expect(keys[0]).toBe("outside");
    expect(keys.at(-1)).toBe("terrace");
    for (const k of keys) expect(STOPS[k], k).toBeTruthy();
  });

  it("does not feature Ai_Gateway", () => {
    render(<App />);
    expect(document.body.textContent).not.toMatch(/Ai_Gateway/);
  });

  it("links the live demos of the new projects", () => {
    render(<App />);
    expect(screen.getByRole("link", {name: "Open the live demo of AgentOps TraceLab"}).getAttribute("href")).toBe("https://agentops-tracelab.vercel.app");
  });

  it("opens project details, closes them, and returns focus", async () => {
    render(<App />);
    const button = screen.getByRole("button", {name: "See details of CareLoop"});
    button.focus();
    fireEvent.click(button);
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("How it works")).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", {name: "Close"}));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(document.activeElement).toBe(button);
  });

  it("offers a retry when the demo model does not load", async () => {
    render(<App />);
    expect(await screen.findByRole("button", {name: "try again"})).toBeTruthy();
  });
});
