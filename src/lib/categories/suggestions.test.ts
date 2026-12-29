import { describe, expect, it } from "vitest";
import { categoryNamed, matchingCategories, suggestedCategories } from "./suggestions";

const record = (merchant: string, categoryId: string) => ({ merchant, categoryId });
const records = [
  record("Maple Market", "gifts"),
  record("Corner Cafe", "coffee"),
  record("Maple Market #12", "groceries"),
  record("Maple Market", "groceries"),
  record("Corner Cafe", "coffee"),
  record("Corner Cafe", "coffee"),
  record("Transit", "bus"),
];
const offered = new Set(["gifts", "coffee", "groceries", "bus"]);

describe("suggestedCategories", () => {
  it("puts the merchant's own categories first, then the most used", () => {
    expect(
      suggestedCategories({ merchant: "maple market", records, offered, current: "" }),
    ).toEqual(["groceries", "gifts", "coffee"]);
  });
  it("falls back to the most used for an unknown or empty merchant", () => {
    for (const merchant of ["New Shop", ""])
      expect(suggestedCategories({ merchant, records, offered, current: "" })).toEqual([
        "coffee",
        "groceries",
        "gifts",
      ]);
  });
  it("leaves out the current category and ones no longer offered", () => {
    expect(
      suggestedCategories({
        merchant: "Maple Market",
        records,
        offered: new Set(["coffee", "groceries", "bus"]),
        current: "groceries",
      }),
    ).toEqual(["coffee", "bus"]);
  });
  it("suggests nothing without history", () => {
    expect(suggestedCategories({ merchant: "Transit", records: [], offered, current: "" })).toEqual(
      [],
    );
  });
});

const categories = [
  { id: "food", name: "Food" },
  { id: "pet", name: "Pet food", parentId: "home" },
  { id: "home", name: "Home" },
  { id: "epicerie", name: "Épicerie", parentId: "food" },
  { id: "sea", name: "Seafood" },
];
it("matches names before paths, ignoring accents", () => {
  const ids = (query: string) => matchingCategories(categories, query).map((c) => c.id);
  expect(ids("food")).toEqual(["food", "pet", "sea", "epicerie"]);
  expect(ids("EPICERIE")).toEqual(["epicerie"]);
  expect(ids("zzz")).toEqual([]);
});
it("finds an existing category by name, top level first", () => {
  const nodes = [
    { id: "child", name: "Rent", parentId: "home" },
    { id: "root", name: "Rent" },
  ];
  expect(categoryNamed(nodes, " rent ")?.id).toBe("root");
  expect(categoryNamed(nodes.slice(0, 1), "Rent")?.id).toBe("child");
  expect(categoryNamed(nodes, "Ren")).toBeUndefined();
});
