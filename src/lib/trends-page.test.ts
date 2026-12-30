import { describe, expect, it } from "vitest";
import type { SpendingRecord } from "./overview-insights";
import {
  activeFilters,
  buildTrendsPage,
  comparisonWindows,
  DEFAULT_TRENDS_FILTERS,
  trendsRowHas,
  trendsRows,
  type TrendsPageInput,
} from "./trends-page";
import type { Category, RecurringItem } from "./types";

const NOW = new Date("2026-12-19T12:00:00Z");
const context = { categories: [] as Category[], recurring: [] as RecurringItem[] };
let nextId = 0;
const row = (day: string, amountCents: number, extra: Partial<SpendingRecord> = {}) =>
  ({
    id: String((nextId += 1)),
    merchant: "Maple Market",
    categoryId: "food",
    categoryName: "Groceries",
    amountCents,
    isIncome: false,
    occurredAt: `${day}T12:00:00Z`,
    ...extra,
  }) as SpendingRecord;
const build = (transactions: SpendingRecord[], input: Partial<TrendsPageInput> = {}) =>
  buildTrendsPage({
    transactions,
    period: "month",
    month: "2026-12",
    side: "spending",
    now: NOW,
    ...input,
  });

describe("headline", () => {
  it("nets refunds, leaves out internal moves and keeps income separate", () => {
    const page = build([
      row("2026-12-01", -10000),
      row("2026-12-03", 2500, { kind: "reimbursement" }),
      row("2026-12-04", -99900, { excludeFromBudget: true }),
      row("2026-12-05", 30000, { isIncome: true }),
    ]);
    expect(page.totalCents).toBe(7500);
    expect(page.summary).toEqual({
      incomeCents: 30000,
      expenseCents: 7500,
      netCents: 22500,
      savingsRatePct: 75,
    });
  });

  it("compares a running month with the earlier month through the same day", () => {
    const page = build([
      row("2026-12-10", -5000),
      row("2026-11-19", -8000),
      row("2026-11-20", -90000),
    ]);
    expect(page.live).toBe(true);
    expect(page.comparison).toMatchObject({ cutoffDay: 19, cents: 8000, deltaCents: -3000 });
  });

  it("compares whole months once the month is finished", () => {
    const rows = [row("2026-11-10", -5000), row("2026-10-31", -8000)];
    expect(build(rows, { month: "2026-11" }).comparison).toMatchObject({
      cutoffDay: null,
      deltaCents: -3000,
    });
    // Nov 30 is the last day of November, so October counts through the 31st.
    const lastDay = build(rows, { month: "2026-11", now: new Date("2026-11-30T12:00:00Z") });
    expect(lastDay.comparison).toMatchObject({ cutoffDay: null, deltaCents: -3000 });
  });

  it("makes no comparison when the earlier period has no records", () => {
    const page = build([row("2026-12-10", -5000)]);
    expect(page.comparison.deltaCents).toBeNull();
    expect(trendsRows(page, "category", context)[0].deltaCents).toBeNull();
  });

  it("counts later-dated records in the total but not in the comparison", () => {
    const page = build([
      row("2026-12-10", -5000),
      row("2026-12-31", -70000),
      row("2026-11-05", -5000),
    ]);
    expect(page.totalCents).toBe(75000);
    expect(page.future).toEqual({ count: 1, cents: 70000 });
    expect(page.comparison.deltaCents).toBe(0);
  });
});

describe("comparison windows", () => {
  it("uses the run before, the same months last year, or six separate months", () => {
    expect(comparisonWindows("6m", "2026-12", "previous")[0]).toEqual([
      "2026-01",
      "2026-02",
      "2026-03",
      "2026-04",
      "2026-05",
      "2026-06",
    ]);
    expect(comparisonWindows("ytd", "2026-02", "previous")).toEqual([["2025-01", "2025-02"]]);
    expect(comparisonWindows("month", "2026-12", "lastYear")).toEqual([["2025-12"]]);
    expect(comparisonWindows("month", "2026-02", "average")).toEqual([
      ["2026-01"],
      ["2025-12"],
      ["2025-11"],
      ["2025-10"],
      ["2025-09"],
      ["2025-08"],
    ]);
  });

  it("cuts a running range at the same day in its last month only", () => {
    const page = build(
      [
        row("2026-12-10", -1000),
        row("2026-05-30", -400),
        row("2026-06-19", -300),
        row("2026-06-20", -9000),
      ],
      { period: "6m" },
    );
    expect(page.comparison).toMatchObject({ cents: 700, deltaCents: 300 });
    expect(page.months?.map((month) => month.cents)).toEqual([0, 0, 0, 0, 0, 1000]);
  });

  it("averages six months to the same day", () => {
    const page = build([row("2026-11-02", -6000), row("2026-10-02", -6000)], {
      filters: { ...DEFAULT_TRENDS_FILTERS, compare: "average" },
    });
    expect(page.comparison).toMatchObject({ averaged: true, cents: 2000, deltaCents: -2000 });
  });
});

describe("daily line", () => {
  it("stops at today while the comparison runs to its month end", () => {
    const days = build([
      row("2026-12-01", -100),
      row("2026-12-10", -200),
      row("2026-11-30", -50),
    ]).days!;
    expect(days).toHaveLength(31);
    expect(days[18]).toEqual({ day: 19, currentCents: 300, compareCents: 0 });
    expect(days[19].currentCents).toBeNull();
    expect(days[30].compareCents).toBe(50);
  });

  it("keeps the end of a longer comparison month", () => {
    const page = build([row("2026-02-01", -100), row("2026-01-31", -700)], { month: "2026-02" });
    expect(page.days).toHaveLength(31);
    expect(page.days![30]).toEqual({ day: 31, currentCents: null, compareCents: 700 });
  });
});

describe("filters", () => {
  const rows = [
    row("2026-12-05", -1000, { payerId: "alex" }),
    row("2026-12-06", -2000, { payerId: "taylor", categoryId: null, categoryName: "" }),
    row("2026-12-18", -4000, { payerId: "alex" }),
    row("2026-12-05", 9000, { payerId: "alex", isIncome: true }),
  ];
  const filtered = (change: object) =>
    build(rows, { filters: { ...DEFAULT_TRENDS_FILTERS, ...change } });

  it("narrows by payer and category without hiding income behind a spending category", () => {
    expect(filtered({ payer: "taylor" }).totalCents).toBe(2000);
    expect(filtered({ category: "food" }).totalCents).toBe(5000);
    expect(filtered({ category: "food" }).summary.incomeCents).toBe(9000);
  });

  it("counts up to a chosen day, and ignores a day from another month", () => {
    const page = filtered({ throughDate: "2026-12-06" });
    expect(page).toMatchObject({ totalCents: 3000, live: false });
    expect(page.comparison.cutoffDay).toBe(6);
    expect(filtered({ throughDate: "2026-11-06" }).totalCents).toBe(7000);
  });

  it("counts only filters that apply to the period on screen", () => {
    const filters = {
      ...DEFAULT_TRENDS_FILTERS,
      compare: "average" as const,
      throughDate: "2026-12-06",
    };
    expect(activeFilters(filters, "month", "2026-12")).toHaveLength(2);
    expect(activeFilters(filters, "month", "2026-11")).toHaveLength(1);
    expect(activeFilters(filters, "6m", "2026-12")).toEqual([]);
    const lastYear = { ...DEFAULT_TRENDS_FILTERS, compare: "lastYear" as const };
    expect(activeFilters(lastYear, "6m", "2026-12")).toEqual(["compare"]);
    // Year to date is compared with last year anyway.
    expect(activeFilters(lastYear, "ytd", "2026-12")).toEqual([]);
  });
});

describe("income against spending", () => {
  it("nets each month, and the months add up to the summary", () => {
    const page = build(
      [
        row("2026-11-02", 50000, { isIncome: true }),
        row("2026-11-05", -60000),
        row("2026-11-06", 5000, { kind: "reimbursement" }),
        row("2026-12-02", 40000, { isIncome: true }),
      ],
      { period: "6m" },
    );
    expect(page.flow!.slice(-2)).toEqual([
      { key: "2026-11", incomeCents: 50000, spendingCents: 55000, netCents: -5000 },
      { key: "2026-12", incomeCents: 40000, spendingCents: 0, netCents: 40000 },
    ]);
    expect(page.flow!.reduce((total, month) => total + month.netCents, 0)).toBe(
      page.summary.netCents,
    );
    expect(build([]).flow).toBeNull();
  });
});

describe("trendsRows", () => {
  it("adds up to the headline and its change, including categories that stopped", () => {
    const page = build([
      row("2026-12-05", -6000),
      row("2026-12-06", -2000, { categoryName: "Fun" }),
      row("2026-11-05", -1000),
      row("2026-11-06", -3000, { categoryName: "Travel" }),
    ]);
    const rows = trendsRows(page, "category", context);
    expect(rows.map((r) => [r.key, r.cents, r.deltaCents])).toEqual([
      ["Groceries", 6000, 5000],
      ["Fun", 2000, 2000],
      ["Travel", 0, -3000],
    ]);
    expect(rows[0].pct).toBe(75);
    expect(rows.reduce((total, r) => total + r.cents, 0)).toBe(page.totalCents);
    expect(rows.reduce((total, r) => total + r.deltaCents!, 0)).toBe(page.comparison.deltaCents);
  });

  it("groups by place, payer, and fixed or flexible", () => {
    const page = build([
      row("2026-12-05", -6000, { payerId: "alex" }),
      row("2026-12-06", -2000, { merchant: " ", categoryId: "rent", categoryName: "Housing" }),
      row("2026-12-07", -500, { payerId: "alex" }),
    ]);
    const categories = [{ id: "rent", budgetGroup: "fixed" }] as Category[];
    const keys = (grouping: "merchant" | "payer" | "type") =>
      trendsRows(page, grouping, { ...context, categories }).map((r) => [r.key, r.cents, r.count]);
    // A record without a place is listed under its category, never as a blank row.
    expect(keys("merchant")).toEqual([
      ["MAPLEMARKET", 6500, 2],
      ["HOUSING", 2000, 1],
    ]);
    expect(keys("payer")).toEqual([
      ["alex", 6500, 2],
      ["__shared", 2000, 1],
    ]);
    expect(keys("type")).toEqual([
      ["flexible", 6500, 2],
      ["fixed", 2000, 1],
    ]);
  });

  const family = [
    { id: "food", name: "Groceries" },
    { id: "snacks", name: "Other", parentId: "food" },
    { id: "travel", name: "Travel" },
    { id: "taxi", name: "Other", parentId: "travel" },
  ] as Category[];
  const familyRows = [
    row("2026-12-05", -6000),
    row("2026-12-06", -2000, { categoryId: "snacks", categoryName: "Other" }),
    row("2026-12-07", -500, { categoryId: "taxi", categoryName: "Other" }),
    row("2026-11-05", -1500, { categoryId: "snacks", categoryName: "Other" }),
  ];

  it("counts subcategories in their parent, whose parts add up to it", () => {
    const tree = { ...context, categories: family };
    const rows = trendsRows(build(familyRows), "category", tree);
    const brief = (list: typeof rows) => list.map((r) => [r.key, r.cents, r.deltaCents]);
    // Two subcategories called "Other" stay with their own parents.
    expect(brief(rows)).toEqual([
      ["food", 8000, 6500],
      ["travel", 500, 500],
    ]);
    expect(brief(rows[0].parts!)).toEqual([
      ["own:food", 6000, 6000],
      ["snacks", 2000, 500],
    ]);
    const behind = (key: string) =>
      familyRows.filter((r) => trendsRowHas(r, key, "category", tree)).map((r) => r.amountCents);
    expect(behind("food")).toEqual([-6000, -2000, -1500]);
    expect(behind("own:food")).toEqual([-6000]);
    expect(behind("snacks")).toEqual([-2000, -1500]);
    const alone = build([row("2026-12-05", -6000)]);
    expect(trendsRows(alone, "category", tree)[0].parts).toBeUndefined();
  });

  it("filters by a parent together with its subcategories", () => {
    const total = (category: string) =>
      build(familyRows, {
        categories: family,
        filters: { ...DEFAULT_TRENDS_FILTERS, category },
      }).totalCents;
    expect(total("food")).toBe(8000);
    expect(total("snacks")).toBe(2000);
  });
});
