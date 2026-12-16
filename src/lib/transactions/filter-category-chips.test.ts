import { describe, expect, it } from "vitest";
import {
  groupCategoryChips,
  withoutCategoryChip,
  type ChipCategory,
} from "./filter-category-chips";

const node = (id: string, name: string, parentId?: string, parentName?: string): ChipCategory => ({
  id,
  name,
  parentId,
  path: parentName ? `${parentName} / ${name}` : name,
});

const categories = [
  node("dining", "Dining"),
  node("out", "Dining Out", "dining", "Dining"),
  node("coffee", "Coffee & Tea", "dining", "Dining"),
  node("fun", "Fun"),
  node("fun-tickets", "Tickets", "fun", "Fun"),
  node("car", "Car"),
  node("car-tickets", "Tickets", "car", "Car"),
  node("rent", "Rent"),
];

describe("groupCategoryChips", () => {
  it("collapses a parent and all of its children into one chip", () => {
    const chips = groupCategoryChips(["dining", "out", "coffee"], categories);
    expect(chips).toEqual([
      { id: "dining", label: "Dining", ids: ["dining", "out", "coffee"], whole: true },
    ]);
  });

  it("collapses regardless of selection order", () => {
    const chips = groupCategoryChips(["coffee", "rent", "dining", "out"], categories);
    expect(chips.map((c) => c.label)).toEqual(["Dining", "Rent"]);
  });

  it("shows each child by short name for a partial selection", () => {
    const chips = groupCategoryChips(["coffee"], categories);
    expect(chips).toEqual([{ id: "coffee", label: "Coffee & Tea", ids: ["coffee"], whole: false }]);
  });

  it("keeps a parent chip separate when only some children are chosen", () => {
    const chips = groupCategoryChips(["dining", "out"], categories);
    expect(chips.map((c) => [c.label, c.whole])).toEqual([
      ["Dining", false],
      ["Dining Out", false],
    ]);
  });

  it("treats a parent with no children as a plain chip", () => {
    expect(groupCategoryChips(["rent"], categories)).toEqual([
      { id: "rent", label: "Rent", ids: ["rent"], whole: false },
    ]);
  });

  it("uses the full path only when two chips share a name", () => {
    expect(
      groupCategoryChips(["fun-tickets", "car-tickets", "rent"], categories).map((c) => c.label),
    ).toEqual(["Fun / Tickets", "Car / Tickets", "Rent"]);
  });

  it("falls back to the ID for an unknown category", () => {
    expect(groupCategoryChips(["gone"], categories)[0].label).toBe("gone");
  });
});

describe("withoutCategoryChip", () => {
  it("removes the parent and every child of a collapsed chip", () => {
    const selected = ["dining", "out", "coffee", "rent"];
    const [dining] = groupCategoryChips(selected, categories);
    expect(withoutCategoryChip(selected, dining)).toEqual(["rent"]);
  });

  it("removes only the one category of a partial chip", () => {
    const selected = ["dining", "out"];
    const chips = groupCategoryChips(selected, categories);
    expect(withoutCategoryChip(selected, chips[1])).toEqual(["dining"]);
  });
});
