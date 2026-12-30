import { expect, it } from "vitest";
import { KEY_TO_NAME } from "@/lib/import/category-map";
import { defaultCategories, isCategorySet, isUntouchedStarter } from "./category-set";
import { addDefaultCategories, buildDefaultCategories } from "./default-tree";

const created = new Date("2026-12-01T00:00:00Z");
const starter = (set: "simple" | "detailed" = "detailed") =>
  buildDefaultCategories(() => crypto.randomUUID(), set).map((row) => ({
    ...row,
    createdAt: created,
    updatedAt: created,
  }));

it("offers 10 plain categories or all 20 with their 60 subcategories", () => {
  expect(starter("simple")).toHaveLength(10);
  expect(starter("simple").every((row) => row.parentId === null)).toBe(true);
  expect(starter()).toHaveLength(80);
  expect(isCategorySet("simple")).toBe(true);
  expect(isCategorySet("medium")).toBe(false);
});

it("keeps every CSV preset target in Simple", () => {
  const names = defaultCategories("simple").map((category) => category.name);
  expect(names).toEqual(expect.arrayContaining(Object.values(KEY_TO_NAME)));
});

it("grows from Simple to the full tree without duplicates", () => {
  const simple = starter("simple");
  const { nodes } = addDefaultCategories({ nodes: simple, merges: [] }, () => crypto.randomUUID());
  expect(nodes).toHaveLength(80);
  expect(simple.every((row) => nodes.some((node) => node.id === row.id))).toBe(true);
});

it("recognizes an untouched starter list, current or older", () => {
  expect(isUntouchedStarter(starter())).toBe(true);
  const legacy = ["Bills & rent", "Groceries", "Dining out", "Shopping", "Transport", "Fun"];
  expect(
    isUntouchedStarter(
      legacy.map((name) => ({
        id: name,
        name,
        parentId: null,
        monthlyBudgetCents: 0,
        createdAt: created,
        updatedAt: created,
      })),
    ),
  ).toBe(true);
});

it("treats any edit, budget, deletion, addition or move as the person's own", () => {
  const edit = (change: (rows: ReturnType<typeof starter>) => ReturnType<typeof starter>) =>
    isUntouchedStarter(change(starter()));
  const later = new Date(created.getTime() + 1);
  expect(edit(([first, ...rest]) => [{ ...first, updatedAt: later }, ...rest])).toBe(false);
  expect(edit(([first, ...rest]) => [{ ...first, monthlyBudgetCents: 100 }, ...rest])).toBe(false);
  expect(edit((rows) => rows.slice(0, -1))).toBe(false);
  expect(edit((rows) => [...rows, { ...rows[0], id: "own", name: "Crafts" }])).toBe(false);
  expect(edit((rows) => rows.map((row) => ({ ...row, parentId: null })))).toBe(false);
  expect(isUntouchedStarter([])).toBe(false);
});
