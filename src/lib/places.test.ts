import { describe, expect, it } from "vitest";
import {
  aboutCents,
  frequentSpots,
  minVisitsFor,
  monthWindow,
  placeNames,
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
  it("lists places from the third visit, most visits first, then by amount", () => {
    const rows = [
      row("Maple Market", "2026-06-02", -500),
      row("Maple Market", "2026-06-09", -500),
      row("Maple Market", "2026-06-16", -500),
      row("Harbour Cafe", "2026-06-02", -900),
      row("Harbour Cafe", "2026-06-03", -900),
      row("Harbour Cafe", "2026-06-04", -900),
      row("Corner Deli", "2026-06-03", -100),
      row("Corner Deli", "2026-06-04", -100),
      row("Corner Deli", "2026-06-05", -100),
      row("Corner Deli", "2026-06-06", -100),
      row("Twice Only", "2026-06-05", -90000),
      row("Twice Only", "2026-06-06", -90000),
      row("One Off", "2026-06-05", -90000),
    ];
    expect(names(rows)).toEqual([
      ["Corner Deli", 4, 400],
      ["Harbour Cafe", 3, 2700],
      ["Maple Market", 3, 1500],
    ]);
    expect(names(rows, { ...window, limit: 1 })).toHaveLength(1);
  });

  it("asks for more visits over a longer period", () => {
    expect([1, 2, 5, 6, 12].map(minVisitsFor)).toEqual([3, 3, 3, 3, 6]);
    const rows = [2, 9, 16].map((day) => row("Maple Market", `2026-06-${10 + day}`));
    expect(frequentSpots(rows, { ...window, minVisits: 3 })).toHaveLength(1);
    expect(frequentSpots(rows, { ...window, minVisits: 4 })).toEqual([]);
  });

  it("counts a day once, however many receipts it has", () => {
    const sameDay = [row("Maple Market", "2026-06-02"), row("Maple Market", "2026-06-02")];
    expect(names(sameDay)).toEqual([]);
    const [spot] = frequentSpots(
      [...sameDay, row("Maple Market", "2026-06-05"), row("Maple Market", "2026-06-08", -1001)],
      window,
    );
    expect(spot).toMatchObject({
      visits: 3,
      cents: 4001,
      perVisitCents: 1334,
      lastDate: "2026-06-08",
    });
    // Newest first, and they add up to the total.
    expect(spot.rows.map((r) => r.amountCents)).toEqual([-1001, -1000, -1000, -1000]);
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
    const often = (merchant: string, extra: object, cents = -1000) => [
      row(merchant, "2026-06-02", cents, extra),
      row(merchant, "2026-06-09", cents, extra),
      row(merchant, "2026-06-16", cents, extra),
    ];
    expect(
      names([
        ...often("Internet", { recurringItemId: "bill" }),
        ...often("Work", { isIncome: true }, 1000),
        ...often("Refund", { kind: "reimbursement" }, 1000),
        ...often("Transfer", { excludeFromBudget: true }),
      ]),
    ).toEqual([]);
  });

  it("covers the month being viewed, up to today", () => {
    expect(monthWindow("2026-10", "2026-11-12")).toEqual({ from: "2026-10-01", to: "2026-10-31" });
    expect(monthWindow("2026-11", "2026-11-12")).toEqual({ from: "2026-11-01", to: "2026-11-12" });
    const rows = ["2026-09-30", "2026-10-01", "2026-10-15", "2026-10-31", "2026-11-01"].map((day) =>
      row("Maple Market", day),
    );
    const viewed = (month: string) =>
      names(rows, { ...monthWindow(month, "2026-11-12"), limit: 3 });
    expect(viewed("2026-10")).toEqual([["Maple Market", 3, 3000]]);
    expect(viewed("2026-11")).toEqual([]);
  });

  it("uses 30 ledger dates including today, without future or invalid dates", () => {
    const now = new Date(2026, 10, 12);
    expect(recentWindow(now)).toEqual({ from: "2026-10-14", to: "2026-11-12" });
    const rows = [
      row("Maple Market", "2026-10-13"),
      row("Maple Market", "2026-10-14"),
      row("Maple Market", "2026-11-01"),
      row("Maple Market", "2026-11-12"),
      row("Maple Market", "2026-11-13"),
      row("Maple Market", "x", -1000, { occurredAt: "invalid" }),
    ];
    expect(names(rows, { ...recentWindow(now), limit: 3 })).toEqual([["Maple Market", 3, 3000]]);
  });
});

it("rounds the average only where cents stop mattering", () => {
  expect([2072, 1000, 999, 549].map(aboutCents)).toEqual([2100, 1000, 999, 549]);
});
