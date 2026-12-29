import { describe, expect, it } from "vitest";
import {
  aboutCents,
  frequentSpots,
  minVisitsFor,
  placeNames,
  placesVisitedOnce,
  recentWindow,
} from "./places";
import type { Transaction } from "./types";

let id = 0;
const row = (merchant: string, date: string, amountCents = -1000, extra = {}) =>
  ({
    id: String(++id),
    merchant,
    emoji: "🧾",
    categoryName: "Groceries",
    amountCents,
    isIncome: false,
    occurredAt: `${date}T12:00:00.000Z`,
    ...extra,
  }) as Transaction;
const window = { from: "2026-06-01", to: "2026-06-30", limit: 10 };
const names = (rows: Transaction[], options = window) =>
  frequentSpots(rows, options).map((spot) => [spot.name, spot.visits, spot.cents]);

describe("frequentSpots", () => {
  it("lists places from the second visit, most visits first, then by amount", () => {
    const rows = [
      row("Maple Market", "2026-06-02", -500),
      row("Maple Market", "2026-06-09", -500),
      row("Harbour Cafe", "2026-06-03", -900),
      row("Harbour Cafe", "2026-06-04", -900),
      row("Corner Deli", "2026-06-03", -100),
      row("Corner Deli", "2026-06-04", -100),
      row("Corner Deli", "2026-06-05", -100),
      row("One Off", "2026-06-05", -90000),
    ];
    expect(names(rows)).toEqual([
      ["Corner Deli", 3, 300],
      ["Harbour Cafe", 2, 1800],
      ["Maple Market", 2, 1000],
    ]);
    expect(names(rows, { ...window, limit: 1 })).toHaveLength(1);
  });

  it("lists places seen on one day only, latest first", () => {
    const rows = [
      row("Maple Market", "2026-06-02"),
      row("Maple Market", "2026-06-09"),
      row("Corner Deli", "2026-06-03"),
      row("Harbour Cafe", "2026-06-05"),
      row("Harbour Cafe", "2026-06-05"),
      row("Before", "2026-05-31"),
    ];
    const once = placesVisitedOnce(rows, window);
    expect(once.map((spot) => [spot.name, spot.cents])).toEqual([
      ["Harbour Cafe", 2000],
      ["Corner Deli", 1000],
    ]);
    expect(placesVisitedOnce(rows, { ...window, limit: 1 })).toHaveLength(1);
  });

  it("asks for more visits over a longer period", () => {
    expect([1, 2, 5, 6, 12].map(minVisitsFor)).toEqual([2, 2, 3, 3, 6]);
    const rows = [2, 9, 16].map((day) => row("Maple Market", `2026-06-${10 + day}`));
    expect(frequentSpots(rows, { ...window, minVisits: 3 })).toHaveLength(1);
    expect(frequentSpots(rows, { ...window, minVisits: 4 })).toEqual([]);
  });

  it("counts a day once, however many receipts it has", () => {
    const sameDay = [row("Maple Market", "2026-06-02"), row("Maple Market", "2026-06-02")];
    expect(names(sameDay)).toEqual([]);
    const [spot] = frequentSpots([...sameDay, row("Maple Market", "2026-06-08", -1001)], window);
    expect(spot).toMatchObject({
      visits: 2,
      cents: 3001,
      perVisitCents: 1501,
      lastDate: "2026-06-08",
    });
    // Newest first, and they add up to the total.
    expect(spot.rows.map((r) => r.amountCents)).toEqual([-1001, -1000, -1000]);
  });

  it("joins spellings under the latest one", () => {
    const rows = [
      row("MapleMarket #12", "2026-06-12"),
      row("Maple market", "2026-06-14"),
      row("Maple Market", "2026-06-10"),
      row("Maple Cafe", "2026-06-14"),
    ];
    expect(names(rows)).toEqual([["Maple market", 3, 3000]]);
    expect([...placeNames(rows).values()]).toEqual(["Maple market", "Maple Cafe"]);
  });

  it("leaves out bills, income, refunds and internal moves", () => {
    const twice = (merchant: string, extra: object, cents = -1000) => [
      row(merchant, "2026-06-02", cents, extra),
      row(merchant, "2026-06-09", cents, extra),
    ];
    expect(
      names([
        ...twice("Internet", { recurringItemId: "bill" }),
        ...twice("Work", { isIncome: true }, 1000),
        ...twice("Refund", { kind: "reimbursement" }, 1000),
        ...twice("Transfer", { excludeFromBudget: true }),
      ]),
    ).toEqual([]);
  });

  it("uses 30 ledger dates including today, without future or invalid dates", () => {
    const now = new Date(2026, 10, 12);
    expect(recentWindow(now)).toEqual({ from: "2026-10-14", to: "2026-11-12" });
    const rows = [
      row("Maple Market", "2026-10-13"),
      row("Maple Market", "2026-10-14"),
      row("Maple Market", "2026-11-12"),
      row("Maple Market", "2026-11-13"),
      row("Maple Market", "x", -1000, { occurredAt: "invalid" }),
    ];
    expect(names(rows, { ...recentWindow(now), limit: 3 })).toEqual([["Maple Market", 2, 2000]]);
  });
});

it("rounds the average only where cents stop mattering", () => {
  expect([2072, 1000, 999, 549].map(aboutCents)).toEqual([2100, 1000, 999, 549]);
});
