import { describe, it, expect } from "vitest";
import { frequentCategoryIds, recentMerchantNames } from "./suggestions";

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
