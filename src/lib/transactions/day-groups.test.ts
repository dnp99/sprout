import { expect, it } from "vitest";
import { groupDayRow } from "@/lib/groups/day-row";
import type { GroupEntry } from "@/lib/groups/dto";
import type { Transaction } from "@/lib/types";
import { countPending, dayHeadings, dayRowTotals, personalDayRow, type DayRow } from "./day-groups";

const today = "2026-12-21";
const row = (id: string, date: string, spentCents = 0, incomeCents = 0): DayRow => ({
  id,
  date,
  spentCents,
  incomeCents,
});

it("heads each day once and gathers later days under one Upcoming heading", () => {
  const rows = [
    row("a", "2026-12-31", 3000),
    row("b", "2026-12-22", 1407),
    row("c", "2026-12-21", 500),
    row("d", "2026-12-20", 6000),
    row("e", "2026-12-20", -291),
  ];
  const headings = dayHeadings(rows, rows, today);
  expect([...headings]).toEqual([
    ["a", { day: "upcoming", count: 2, ids: ["a", "b"], spentCents: 4407, incomeCents: 0 }],
    ["c", { day: "2026-12-21", count: 1, ids: ["c"], spentCents: 500, incomeCents: 0 }],
    ["d", { day: "2026-12-20", count: 2, ids: ["d", "e"], spentCents: 5709, incomeCents: 0 }],
  ]);
  expect(dayRowTotals(rows)).toEqual({
    spentCents: 10616,
    incomeCents: 0,
  });
  // Oldest first puts Upcoming last.
  expect([...dayHeadings([...rows].reverse(), rows, today).keys()]).toEqual(["e", "c", "b"]);
});

it("states the whole day's total when a page starts or ends partway through it", () => {
  const all = [row("a", "2026-12-20", 100), row("b", "2026-12-20", 250)];
  expect(dayHeadings([all[0]], all, today).get("a")?.spentCents).toBe(350);
  expect(dayHeadings([all[1]], all, today).get("b")?.spentCents).toBe(350);
  // Selecting the day must cover what its total covers.
  expect(dayHeadings([all[0]], all, today).get("a")?.ids).toEqual(["a", "b"]);
});

it("counts Personal records the way the list's totals do", () => {
  const txn = (change: Partial<Transaction>) =>
    personalDayRow({
      id: "t",
      occurredAt: "2026-12-20T12:00:00Z",
      amountCents: -500,
      isIncome: false,
      ...change,
    } as Transaction);
  expect(txn({})).toEqual(row("t", "2026-12-20", 500));
  expect(txn({ amountCents: 200 }).spentCents).toBe(-200);
  expect(txn({ amountCents: 900, isIncome: true })).toEqual(row("t", "2026-12-20", 0, 900));
  expect(txn({ excludeFromBudget: true })).toEqual(row("t", "2026-12-20"));
});

it("counts group expenses, refunds and income only", () => {
  const entry = (kind: string, amountCents: number) =>
    groupDayRow({ id: "g", occurredOn: "2026-12-20", kind, amountCents } as GroupEntry);
  expect(entry("expense", -500).spentCents).toBe(500);
  expect(entry("refund", 200).spentCents).toBe(-200);
  expect(entry("income", 900)).toEqual(row("g", "2026-12-20", 0, 900));
});

it("counts pending purchases under Upcoming without adding to its amount", () => {
  const rows = [row("a", "2026-12-31", 3000), row("b", "2026-12-20", 100)];
  const headings = dayHeadings(rows, rows, today);
  expect(countPending(headings, 2)).toBeNull();
  expect(headings.get("a")).toMatchObject({ count: 3, ids: ["a"], spentCents: 3000 });
  expect(headings.get("b")?.count).toBe(1);
  // With no upcoming record they get a heading of their own.
  const past = dayHeadings([rows[1]], [rows[1]], today);
  expect(countPending(past, 2)).toMatchObject({ day: "upcoming", count: 2, spentCents: 0 });
  expect(countPending(past, 0)).toBeNull();
});
