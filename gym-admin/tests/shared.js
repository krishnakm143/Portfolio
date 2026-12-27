// @vitest-environment node
import {describe, expect, it} from "vitest";
import {addDays, daysBetween, isDay, membershipEnd, renewalStart, showDate, todayIn} from "../shared/dates.js";
import {DEFAULT_TEMPLATES, fillTemplate, PLACEHOLDERS, TEMPLATE_KINDS} from "../shared/messages.js";
import {rupees} from "../shared/money.js";
import {cleanPhone, telLink, waLink} from "../shared/phone.js";
import {upiUri} from "../shared/upi.js";

describe("dates", () => {
  it("takes today from India, not from the server's clock", () => {
    expect(todayIn("Asia/Kolkata", new Date("2026-12-26T18:29:59Z"))).toBe("2026-12-26");
    expect(todayIn("Asia/Kolkata", new Date("2026-12-26T18:30:00Z"))).toBe("2026-12-27");
    expect(todayIn("Asia/Kolkata", new Date("2026-12-31T19:00:00Z"))).toBe("2027-01-01");
  });

  it("moves across months, years and leap days", () => {
    expect(addDays("2026-12-26", 7)).toBe("2027-01-02");
    expect(addDays("2028-03-01", -1)).toBe("2028-02-29");
    expect(daysBetween("2026-12-26", "2027-01-02")).toBe(7);
    expect(daysBetween("2027-01-02", "2026-12-26")).toBe(-7);
  });

  it.each([
    ["2026-01-05", "month", 1, "2026-02-04"],
    ["2026-01-31", "month", 1, "2026-02-28"],
    ["2028-01-31", "month", 1, "2028-02-29"],
    ["2026-01-30", "month", 1, "2026-02-28"],
    ["2026-01-29", "month", 1, "2026-02-28"],
    ["2028-01-29", "month", 1, "2028-02-28"],
    ["2026-03-01", "month", 1, "2026-03-31"],
    ["2026-01-31", "month", 3, "2026-04-30"],
    ["2026-10-31", "month", 4, "2027-02-28"],
    ["2026-12-01", "month", 1, "2026-12-31"],
    ["2026-12-26", "month", 12, "2027-12-25"],
    ["2028-02-29", "month", 12, "2029-02-28"],
    ["2026-12-26", "day", 1, "2026-12-26"],
    ["2026-12-26", "day", 10, "2027-01-04"]
  ])("%s for %s x %i ends on %s", (start, unit, count, end) => expect(membershipEnd(start, unit, count)).toBe(end));

  it("starts a renewal after the current end, or today when that has passed", () => {
    expect(renewalStart("2027-01-10", "2026-12-26")).toBe("2027-01-11");
    expect(renewalStart("2026-12-26", "2026-12-26")).toBe("2026-12-27");
    expect(renewalStart("2026-12-25", "2026-12-26")).toBe("2026-12-26");
    expect(renewalStart("2026-11-01", "2026-12-26")).toBe("2026-12-26");
    expect(renewalStart(null, "2026-12-26")).toBe("2026-12-26");
  });

  it("shows and checks dates", () => {
    expect(showDate("2026-12-06")).toBe("6 Dec 2026");
    expect(showDate(null)).toBe("");
    expect(isDay("2026-02-29")).toBe(false);
    expect(isDay("2028-02-29")).toBe(true);
    expect(isDay("26-12-2026")).toBe(false);
  });
});

describe("phone", () => {
  it.each(["+91 98765-43210", "098765 43210", "98765 43210", "919876543210", "0091 98765 43210", "(98765) 43210", "+91\u00a098765\u201143210", "९८७६५४३२१०"])(
    "reads %s", text => expect(cleanPhone(text)).toBe("9876543210"));

  it("keeps a number that itself starts with 91", () => expect(cleanPhone("9198765432")).toBe("9198765432"));

  it.each(["", null, undefined, "12345", "5876543210", "98765432101", "+1 98765 43210", "98765 4321O"])(
    "refuses %s", text => expect(cleanPhone(text)).toBeNull());

  it("makes links with the country code", () => {
    expect(waLink("098765 43210", "Namaste & hello\nकल")).toBe(`https://wa.me/919876543210?text=${encodeURIComponent("Namaste & hello\nकल")}`);
    expect(waLink("9876543210")).toBe("https://wa.me/919876543210");
    expect(telLink("98765 43210")).toBe("tel:+919876543210");
    expect(waLink("")).toBeNull();
    expect(telLink("123")).toBeNull();
  });
});

describe("money", () => {
  it("groups the Indian way", () => {
    expect(rupees(2700)).toBe("₹2,700");
    expect(rupees(120000)).toBe("₹1,20,000");
    expect(rupees(12345678)).toBe("₹1,23,45,678");
    expect(rupees(0)).toBe("₹0");
    expect(rupees(-500)).toBe("-₹500");
  });

  it("fills a UPI address", () => {
    expect(upiUri({id: "gym@bank", name: "Udaan Fitness", amount: 2700, note: "Fees & more"}))
      .toBe("upi://pay?pa=gym@bank&pn=Udaan%20Fitness&am=2700.00&cu=INR&tn=Fees%20%26%20more");
    expect(upiUri({id: "gym@bank", name: "Udaan"})).toBe("upi://pay?pa=gym@bank&pn=Udaan&cu=INR");
  });
});

describe("messages", () => {
  it("has a message for every kind, with known placeholders only", () => {
    expect(Object.keys(DEFAULT_TEMPLATES)).toEqual(TEMPLATE_KINDS);
    for (const text of Object.values(DEFAULT_TEMPLATES)) {
      for (const [, key] of text.matchAll(/\{(\w+)\}/g)) expect(PLACEHOLDERS).toContain(key);
      expect(text).not.toMatch(/[\u2013\u2014]/);
    }
  });

  it("fills values, and writes numbers and dates for people", () => {
    expect(fillTemplate("{name}: {due} until {end_date}", {name: "Asha", due: 2700, end_date: "2026-12-26"})).toBe("Asha: ₹2,700 until 26 Dec 2026");
    expect(fillTemplate("{due}", {due: "₹500"})).toBe("₹500");
  });

  it("drops a line without its value and keeps unknown placeholders", () => {
    expect(fillTemplate("Hello {name}\nUPI: {upi}\n{offer} wala {Name}", {name: "Asha", upi: ""})).toBe("Hello Asha\n{offer} wala {Name}");
    expect(fillTemplate("A\n\n{plan}\n\nB", {})).toBe("A\n\nB");
  });

  it("puts names in as they are", () => {
    expect(fillTemplate("{name}!", {name: "$& {due} $1"})).toBe("$& {due} $1!");
  });
});
