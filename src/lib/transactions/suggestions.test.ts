import { describe, it, expect } from "vitest";
import {
  entryQuickPicks,
  frequentCategoryIds,
  lastCategoryByMerchant,
  recentMerchantNames,
} from "./suggestions";

describe("frequentCategoryIds", () => {
  it("orders by count, then first appearance, skipping income and null", () => {
    const records = [
      { categoryId: "food" },
      { categoryId: "transport" },
      { categoryId: "food" },
      { categoryId: null },
      { categoryId: "bills", kind: "income" },
      { categoryId: "transport" },
      { categoryId: "fun" },
    ];
    expect(frequentCategoryIds(records)).toEqual(["food", "transport", "fun"]);
  });

  it("breaks count ties by the order first seen and honors the limit", () => {
    const records = [
      { categoryId: "b" },
      { categoryId: "a" },
      { categoryId: "c" },
      { categoryId: "a" },
      { categoryId: "b" },
      { categoryId: "c" },
    ];
    expect(frequentCategoryIds(records, 2)).toEqual(["b", "a"]);
  });
});

describe("recentMerchantNames", () => {
  it("keeps the most recent distinct names, newest first", () => {
    const records = [
      { merchant: "Costco", date: "2026-12-01" },
      { merchant: "Safeway", date: "2026-12-08" },
      { merchant: "costco", date: "2026-12-09" },
      { merchant: "  ", date: "2026-12-10" },
      { merchant: null, date: "2026-12-11" },
    ];
    // "costco" is the latest use of that name; casing from the latest wins.
    expect(recentMerchantNames(records)).toEqual(["costco", "Safeway"]);
  });

  it("honors the limit", () => {
    const records = [
      { merchant: "A", date: "2026-01-01" },
      { merchant: "B", date: "2026-01-02" },
      { merchant: "C", date: "2026-01-03" },
      { merchant: "D", date: "2026-01-04" },
    ];
    expect(recentMerchantNames(records, 2)).toEqual(["D", "C"]);
  });
});

describe("entryQuickPicks", () => {
  const categories = [
    { id: "food", name: "Food", emoji: "🛒" },
    { id: "old", name: "Old", emoji: "📦", archived: true },
  ];
  const records = [
    { categoryId: "old", merchant: "Corner Shop", date: "2026-11-01" },
    { categoryId: "food", merchant: "Maple Market", date: "2026-11-03" },
    { categoryId: "food", merchant: "maple market", date: "2026-11-04" },
  ];

  it("suggests frequent categories, skipping archived ones, and recent merchants", () => {
    const picks = entryQuickPicks({ records, categories, withCategories: true });
    expect(picks.frequentCategories?.map((c) => c.id)).toEqual(["food"]);
    expect(picks.recentMerchants).toEqual(["maple market", "Corner Shop"]);
  });

  it("omits category chips for income but keeps merchants", () => {
    const picks = entryQuickPicks({ records, categories, withCategories: false });
    expect(picks.frequentCategories).toBeUndefined();
    expect(picks.recentMerchants).toHaveLength(2);
  });

  it("ignores category IDs that no longer exist", () => {
    const picks = entryQuickPicks({
      records: [{ categoryId: "gone", date: "2026-11-01" }],
      categories,
      withCategories: true,
    });
    expect(picks.frequentCategories).toEqual([]);
  });
});

describe("category last used for a merchant", () => {
  const records = [
    { merchant: "Maple Market", categoryId: "food", date: "2026-11-02" },
    { merchant: " maple market ", categoryId: "gifts", date: "2026-12-01" },
    { merchant: "Maple Market", categoryId: null, date: "2026-12-05" },
    { merchant: "Alex", categoryId: "food", kind: "income", date: "2026-12-01" },
    { merchant: "Old Shop", categoryId: "gone", date: "2026-12-01" },
  ];
  it("uses the latest categorized record, ignoring case, spaces and income", () => {
    expect([...lastCategoryByMerchant(records)]).toEqual([
      ["maple market", "gifts"],
      ["old shop", "gone"],
    ]);
  });
  it("never offers an archived category, or any for income", () => {
    const categories = [
      { id: "gifts", name: "Gifts", emoji: "🎁" },
      { id: "gone", name: "Gone", emoji: "📦", archived: true },
    ];
    const picks = entryQuickPicks({ records, categories, withCategories: true });
    expect(picks.categoryForMerchant?.("MAPLE MARKET")).toBe("gifts");
    expect(picks.categoryForMerchant?.("Old Shop")).toBeUndefined();
    expect(picks.categoryForMerchant?.("Nowhere")).toBeUndefined();
    expect(
      entryQuickPicks({ records, categories, withCategories: false }).categoryForMerchant,
    ).toBeUndefined();
  });
});
