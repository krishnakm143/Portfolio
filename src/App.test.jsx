import {fireEvent, render, screen, waitFor, within} from "@testing-library/react";
import {beforeEach, describe, expect, it, vi} from "vitest";
import App from "./App";
import {person, projects} from "./content";

beforeEach(() => {
  window.matchMedia = q => ({matches: q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}});
  window.ResizeObserver = class { observe() {} disconnect() {} };
  vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("offline"))));
});

describe("App without WebGL", () => {
  it("shows the headline, every project and the resume", async () => {
    render(<App />);
    expect(screen.getByRole("heading", {level: 1, name: person.name})).toBeTruthy();
    for (const p of projects) expect(document.getElementById(p.id)).toBeTruthy();
    expect(screen.getAllByRole("link", {name: "Download resume"})[0].getAttribute("href")).toBe(person.resume);
    await waitFor(() => expect(document.documentElement.classList.contains("has-robot")).toBe(false));
  });

  it("opens project details, closes them, and returns focus", async () => {
    render(<App />);
    const button = screen.getByRole("button", {name: "See details of GraphRAG Scholar"});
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
