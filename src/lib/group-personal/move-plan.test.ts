import { expect, it } from "vitest";
import type { GroupSnapshot } from "@/lib/groups/dto";
import type { Transaction } from "@/lib/types";
import { matchPurchases, planMove } from "./move-plan";
import { MAX_MOVE_PURCHASES, parseMovePurchases } from "./move-validation";

const member = (id: string) => ({ id, name: id, status: "active", role: "member", userId: id });
const data = {
  group: { id: "maple", memberId: "alex", revision: 1 },
  members: [member("alex"), member("taylor")],
  categories: [
    { id: "food", name: "Food", archived: false, parentId: null },
    { id: "other", name: "Other", archived: false, parentId: null },
  ],
  splitDefaults: { method: "equal", valid: true, participants: [] },
  categorySplits: [],
  // Other is entirely Taylor's, so Alex keeps no share of it.
  categorySplitRules: [{ categoryId: "other", participants: [{ memberId: "taylor", weight: 1 }] }],
  entries: [],
} as unknown as GroupSnapshot;
const row = (id: string, over: Partial<Transaction> = {}) =>
  ({
    id,
    merchant: "Maple Cafe",
    amountCents: -2001,
    categoryId: null,
    categoryName: "",
    occurredAt: "2026-10-25T12:00:00Z",
    ...over,
  }) as Transaction;

it("matches by the group's history, then by name, and reports the rest", () => {
  const matches = matchPurchases(
    [
      row("known", { merchant: "Maple Market", categoryId: "p", categoryName: "Food" }),
      row("named", { categoryId: "p", categoryName: "food" }),
      row("none", { categoryId: "p", categoryName: "Travel" }),
    ],
    data,
    (merchant) => (merchant === "Maple Market" ? { categoryId: "other" } : undefined),
  );
  expect(matches.map((match) => match.categoryId)).toEqual(["other", "food", ""]);
});

it("adds up shares in cents and uses the chosen category only where nothing matched", () => {
  const matches = [
    { row: row("a", { note: "Mine" }), categoryId: "food" },
    { row: row("b"), categoryId: "" },
  ];
  const plan = planMove(matches, data, "food");
  expect(plan.purchases).toEqual([
    { id: "a", categoryId: "food" },
    { id: "b", categoryId: "food" },
  ]);
  expect(plan.basis.totalCents).toBe(4002);
  expect([2000, 2001, 2002]).toContain(plan.basis.shareCents);
  expect(Number.isInteger(plan.basis.shareCents)).toBe(true);
  expect(plan).toMatchObject({ notes: 1, notesWithoutShare: 0 });
});

const uuid = (n: number) => `11111111-1111-4111-8111-${String(n).padStart(12, "0")}`;
const purchases = (count: number) =>
  Array.from({ length: count }, (_, n) => ({ id: uuid(n), categoryId: uuid(0) }));

it("accepts a bounded list of distinct purchases, each with a category", () => {
  const full = purchases(MAX_MOVE_PURCHASES);
  expect(parseMovePurchases({ purchases: full }).purchases).toEqual(full);
  // The whole batch has to fit the group API's request limit.
  expect(JSON.stringify({ purchases: full }).length).toBeLessThan(31000);
  for (const bad of [
    [],
    purchases(MAX_MOVE_PURCHASES + 1),
    [...purchases(1), ...purchases(1)],
    [{ id: uuid(1), categoryId: "" }],
  ])
    expect(() => parseMovePurchases({ purchases: bad })).toThrow();
  expect(() =>
    parseMovePurchases({ purchases: purchases(1), personalShare: { enabled: "yes" } }),
  ).toThrow();
});
