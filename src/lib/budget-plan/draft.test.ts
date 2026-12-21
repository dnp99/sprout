import { describe, expect, it } from "vitest";
import { amountText, buildBudgetTree, parseAmountDraft, resolveAmounts } from "./draft";

describe("parseAmountDraft", () => {
  it("reads blank and zero as not budgeted, and unreadable text as an error", () => {
    expect(["", "  ", "0", "0.00", "$0"].map((v) => parseAmountDraft(v, "en-CA"))).toEqual([
      0, 0, 0, 0, 0,
    ]);
    expect(parseAmountDraft("1,250.50", "en-CA")).toBe(125050);
    expect(parseAmountDraft("1 250,50", "fr-CA")).toBe(125050);
    expect(parseAmountDraft("12x", "en-CA")).toBeNull();
    expect(parseAmountDraft("-5", "en-CA")).toBeNull();
  });
});

describe("resolveAmounts", () => {
  it("reports only real changes, keeps saved values and ignores deleted ids", () => {
    const result = resolveAmounts(
      { food: 60000, rent: 100000, fun: 0 },
      { food: "600.00", rent: "1,100", gone: "50" },
      "en-CA",
    );
    expect(result.cents).toEqual({ food: 60000, rent: 110000, fun: 0 });
    expect(result.changed).toEqual({ rent: 110000 });
    expect(result.invalid).toEqual([]);
  });

  it("flags unreadable drafts without turning them into a saved zero", () => {
    const result = resolveAmounts({ food: 60000 }, { food: "abc" }, "en-CA");
    expect(result.invalid).toEqual(["food"]);
    expect(result.changed).toEqual({});
  });
});

it("shows the draft text while there is one, otherwise the saved amount", () => {
  expect(amountText({}, "food", 60000, "en-CA")).toBe("600");
  expect(amountText({ food: "" }, "food", 60000, "en-CA")).toBe("");
});

it("groups children under parents, sums both and promotes orphans", () => {
  const tree = buildBudgetTree(
    [
      { id: "food", parentId: null },
      { id: "transit" },
      { id: "groceries", parentId: "food" },
      { id: "orphan", parentId: "missing" },
    ],
    { food: 100, groceries: 200, transit: 5 },
  );
  expect(tree.map((node) => [node.root.id, node.children.length, node.totalCents])).toEqual([
    ["food", 1, 300],
    ["transit", 0, 5],
    ["orphan", 0, 0],
  ]);
});
