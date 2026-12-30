import { describe, expect, it } from "vitest";
import {
  flowColumn,
  flowLayout,
  mixLayouts,
  moneyFlow,
  strandRanks,
  type FlowStrand,
  openStrands,
  splitFrom,
  strandCents,
} from "./money-flow";
import type { SpendingRecord } from "./overview-insights";
import { buildTrendsPage, trendsRows } from "./trends-page";
import type { Category } from "./types";

const row = (name: string, amountCents: number, extra: Partial<SpendingRecord> = {}) =>
  ({
    id: name + amountCents,
    merchant: "Maple Market",
    categoryId: name,
    categoryName: name,
    amountCents,
    isIncome: false,
    occurredAt: "2026-11-05T12:00:00Z",
    ...extra,
  }) as SpendingRecord;
const pay = (source: string | null, cents: number) =>
  row("", cents, { isIncome: true, incomeSourceName: source, id: `pay${source}` });
const flow = (transactions: SpendingRecord[]) => {
  const page = buildTrendsPage({
    transactions,
    period: "month",
    month: "2026-11",
    side: "spending",
    now: new Date("2026-12-19T12:00:00Z"),
  });
  return moneyFlow(page, trendsRows(page, "category", { categories: [], recurring: [] }));
};
const brief = (strands: ReturnType<typeof flow>["out"]) =>
  strands.map((s) => [s.key ?? s.kind, s.cents]);

describe("moneyFlow", () => {
  it("splits income into the largest categories, the rest and what was left", () => {
    const result = flow([
      pay("Salary", 90000),
      pay(null, 10000),
      ...["A", "B", "C", "D", "E", "F", "G"].map((name, index) => row(name, -8000 + index * 1000)),
    ]);
    expect(brief(result.into)).toEqual([
      ["Salary", 90000],
      ["", 10000],
    ]);
    expect(brief(result.out)).toEqual([
      ["left", 65000],
      ["A", 8000],
      ["B", 7000],
      ["C", 6000],
      ["D", 5000],
      ["E", 4000],
      ["rest", 5000],
    ]);
    expect(result.out.reduce((total, s) => total + s.cents, 0)).toBe(result.incomeCents);
  });

  it("names a single remaining category instead of calling it the rest", () => {
    const names = ["A", "B", "C", "D", "E", "F"];
    const result = flow([pay("Salary", 90000), ...names.map((name) => row(name, -1000))]);
    expect(result.out.filter((s) => s.kind === "rest")).toEqual([]);
    expect(result.out).toHaveLength(7);
  });

  it("reports spending beyond income, with nothing left", () => {
    const result = flow([pay("Salary", 5000), row("A", -8000)]);
    expect(result.overCents).toBe(3000);
    expect(brief(result.out)).toEqual([["A", 8000]]);
  });
});

it("splits an opened category into parts that carry the same money", () => {
  const strand = {
    key: "food",
    kind: "category" as const,
    cents: 8000,
    parts: [
      { key: "own:food", kind: "part" as const, cents: 6000 },
      { key: "snacks", kind: "part" as const, cents: 2000 },
    ],
  };
  const left = { key: null, kind: "left" as const, cents: 500 };
  expect(openStrands([strand, left], [])).toEqual([strand, left]);
  const opened = openStrands([strand, left], ["food"]);
  expect(opened.map((s) => [s.kind, strandCents(s)])).toEqual([
    ["heading", 0],
    ["part", 6000],
    ["part", 2000],
    ["left", 500],
  ]);
});

it("gives thin strands room for a label", () => {
  const { slots, height } = flowColumn([10000, 100], 0.01, 44);
  expect(slots[0]).toEqual({ top: 0, height: 108, barTop: 4, barHeight: 100 });
  expect(slots[1]).toEqual({ top: 108, height: 44, barTop: 129, barHeight: 2 });
  expect(height).toBe(152);
});

it("splits and rejoins a category without its money leaving the bar", () => {
  const part = (key: string, cents: number) => ({ key, kind: "part" as const, cents });
  const food = {
    key: "food",
    kind: "category" as const,
    cents: 8000,
    parts: [part("own:food", 6000), part("snacks", 2000)],
  };
  const sizes = { pxPerCent: 0.01, minSlot: 44, hubHeight: 80, leftHeight: 0 };
  const closed = flowLayout([food], sizes);
  const open = flowLayout(openStrands([food], ["food"]), sizes);
  const whole = closed.places["category:food"];

  const opening = mixLayouts(splitFrom(closed, food, true), open, 0);
  expect(opening.places["part:own:food"]).toMatchObject({ barTop: whole.barTop, barHeight: 60 });
  expect(opening.places["part:snacks"]).toMatchObject({
    barTop: whole.barTop + 60,
    barHeight: 20,
    hubTop: whole.hubTop + 60,
  });
  expect(mixLayouts(splitFrom(closed, food, true), open, 1)).toEqual(open);

  const closing = mixLayouts(splitFrom(open, food, false), closed, 0).places["category:food"];
  expect(closing.barTop).toBe(open.places["part:own:food"].barTop);
  const last = open.places["part:snacks"];
  expect(closing.barTop + closing.barHeight).toBe(last.barTop + last.barHeight);
});

it("gathers a category's smaller parts, and names every strand in full", () => {
  const ids = ["food", ...Array.from({ length: 7 }, (_, index) => `part${index}`)];
  const categories = ids.map(
    (id, index) =>
      ({ id, name: id, parentId: index ? "food" : null, emoji: "", color: "" }) as Category,
  );
  const page = buildTrendsPage({
    transactions: [pay("Salary", 90000), ...ids.map((id, index) => row(id, -8000 + index * 1000))],
    period: "month",
    month: "2026-11",
    side: "spending",
    now: new Date("2026-12-19T12:00:00Z"),
  });
  const rows = trendsRows(page, "category", { categories, recurring: [] });
  const partsOf = (full: boolean) =>
    moneyFlow(page, rows, full).out.find((strand) => strand.kind === "category")!.parts!;
  expect(partsOf(false)).toHaveLength(6);
  expect(partsOf(false).at(-1)).toEqual({ key: "food", kind: "partRest", cents: 6000 });
  expect(partsOf(true)).toHaveLength(8);
  for (const full of [false, true])
    expect(partsOf(full).reduce((sum, part) => sum + part.cents, 0)).toBe(36000);
});

it("ranks categories as the ring does, with subcategories under their own", () => {
  const strand = (kind: FlowStrand["kind"], key: string | null, parts?: FlowStrand[]) => ({
    kind,
    key,
    cents: 100,
    parts,
  });
  const out = [
    strand("category", "food", [strand("part", "snacks"), strand("partRest", "food")]),
    strand("left", null),
    strand("category", "fun"),
    strand("rest", null),
  ];
  expect(strandRanks(out)).toEqual({
    "category:food": 0,
    "part:snacks": 0,
    "partRest:food": 0,
    "category:fun": 1,
    "rest:null": null,
  });
});
