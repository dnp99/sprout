import { expect, it } from "vitest";
import { categoryFamilyIds, quickSearch, type QuickRecord } from "./quick-search";

const pages = ["Overview", "Transactions", "Budget"].map((label) => ({ id: label, label }));
const categories = [
  { id: "eat", name: "Eating out", emoji: "🍽️" },
  { id: "cafe", name: "Cafés", emoji: "☕", parentId: "eat" },
  { id: "decaf", name: "Office cafe", emoji: "🏢" },
];
const record = (id: number): QuickRecord => ({
  id: `${id}`,
  name: "Harbour Cafe",
  emoji: "☕",
  category: "Cafés",
  date: "2026-06-05",
  amountCents: -450,
});
const source = {
  pages,
  categories,
  findRecords: () => Array.from({ length: 11 }, (_, index) => record(index)),
};

it("lists only the pages until something is typed", () => {
  expect(quickSearch("  ", source)).toEqual({
    pages,
    categories: [],
    records: [],
    recordCount: 0,
  });
});
it("finds names without accents, those starting with the text first, under their parent", () => {
  expect(quickSearch("cafe", source).categories.map((row) => row.path)).toEqual([
    "Eating out / Cafés",
    "Office cafe",
  ]);
  expect(quickSearch("bud", source).pages.map((page) => page.id)).toEqual(["Budget"]);
});
it("shortens the records but says how many there are", () => {
  const found = quickSearch("cafe", source);
  expect(found.records).toHaveLength(8);
  expect(found.recordCount).toBe(11);
});
it("opens a parent with its subcategories", () => {
  expect(categoryFamilyIds(categories, "eat")).toEqual(["eat", "cafe"]);
  expect(categoryFamilyIds(categories, "cafe")).toEqual(["cafe"]);
});
