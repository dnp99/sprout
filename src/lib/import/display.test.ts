import { describe, expect, it } from "vitest";
import {
  displayMerchant,
  groupRowsByDay,
  formatImportDay,
  importDateRange,
  importedTotals,
  importIsoRange,
  matchesReviewFilter,
  reviewSummary,
  importDay,
  skippedRowIndexes,
} from "./display";
import type { MappedRow } from "./types";

const row = (occurredAt: string, merchant = "X"): MappedRow => ({
  occurredAt,
  merchant,
  amountCents: -100,
  sourceCategory: null,
  sourceTransactionType: null,
  sourceIncome: null,
  sourceAccount: null,
  note: null,
});

describe("displayMerchant", () => {
  it("title-cases shouty bank text", () => {
    expect(displayMerchant("UBER EATS TORONTO")).toBe("Uber Eats Toronto");
    expect(displayMerchant("ANTHROPIC* CLAUDE SUB SAN FRANCISCO")).toBe(
      "Anthropic* Claude Sub San Francisco",
    );
  });

  it("keeps codes, numbers and short tokens", () => {
    expect(displayMerchant("HOMESENSE 086 TORONTO")).toBe("Homesense 086 Toronto");
    expect(displayMerchant("SP EQ3 RETAIL WINNIPEG")).toBe("SP EQ3 Retail Winnipeg");
    expect(displayMerchant("PRESTO AUTO/T9DH52XD25 TORONTO")).toBe(
      "Presto Auto/T9DH52XD25 Toronto",
    );
  });

  it("collapses bank padding spaces", () => {
    expect(displayMerchant("UBER EATS          TORONTO")).toBe("Uber Eats Toronto");
    expect(displayMerchant("  Propeller   Coffee ")).toBe("Propeller Coffee");
  });

  it("leaves mixed-case names alone", () => {
    expect(displayMerchant("Propeller Coffee Toronto")).toBe("Propeller Coffee Toronto");
    expect(displayMerchant("")).toBe("");
  });
});

describe("importDay", () => {
  it("reads ISO dates as local days", () => {
    const d = importDay("2026-12-09")!;
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 11, 9]);
    expect(importDay("12/09/2026")).toBeNull();
  });
});

describe("groupRowsByDay", () => {
  it("groups in first-seen order and keeps file indexes", () => {
    const groups = groupRowsByDay([
      row("2026-12-09"),
      row("2026-12-08"),
      row("2026-12-09"),
      row("bad"),
    ]);
    expect(groups.map((g) => g.day)).toEqual(["2026-12-09", "2026-12-08", ""]);
    expect(groups[0]!.rows.map((r) => r.index)).toEqual([0, 2]);
  });
});

describe("importDateRange", () => {
  it("returns earliest and latest readable days", () => {
    const range = importDateRange([row("2026-12-09"), row("2026-12-01"), row("x")])!;
    expect(range.from.getDate()).toBe(1);
    expect(range.to.getDate()).toBe(9);
    expect(importDateRange([row("x")])).toBeNull();
  });
});

describe("skippedRowIndexes", () => {
  it("maps CSV line numbers to row indexes", () => {
    expect(skippedRowIndexes([{ row: 2, reason: "missing merchant" }]).get(0)).toBe(
      "missing merchant",
    );
  });
});

describe("reviewSummary", () => {
  const base = {
    clientId: "a",
    merchant: "X",
    occurredAt: "2026-12-09",
    excludeFromBudget: false,
    sourceCategory: null,
    incomeSourceId: null,
    sourceAccount: null,
    note: null,
  };
  const rows = [
    {
      ...base,
      clientId: "1",
      amountCents: -2695,
      kind: "expense" as const,
      suggestedCategoryId: "c",
      categorySource: "ai" as const,
      duplicate: false,
    },
    {
      ...base,
      clientId: "2",
      amountCents: -3164,
      kind: "expense" as const,
      suggestedCategoryId: null,
      categorySource: null,
      duplicate: true,
    },
    {
      ...base,
      clientId: "3",
      amountCents: 50000,
      kind: "income" as const,
      suggestedCategoryId: null,
      categorySource: null,
      duplicate: false,
    },
  ];

  it("totals cents and counts what needs attention", () => {
    expect(reviewSummary(rows)).toEqual({
      totalCents: 44141,
      counts: { all: 3, needs: 1, ai: 1, duplicate: 1 },
    });
  });

  it("filters rows", () => {
    expect(rows.filter((r) => matchesReviewFilter(r, "needs")).map((r) => r.clientId)).toEqual([
      "2",
    ]);
    expect(rows.filter((r) => matchesReviewFilter(r, "all"))).toHaveLength(3);
  });
});

describe("formatImportDay", () => {
  it("shows the CSV's own day in any time zone", () => {
    expect(formatImportDay(importDay("2026-12-09")!, "en-CA")).toBe("Dec 9");
  });
});

describe("importedTotals", () => {
  it("nets budget rows and spans every day", () => {
    const out = importedTotals([
      { amountCents: -2695, occurredAt: "2026-12-09", kind: "expense" },
      { amountCents: -50000, occurredAt: "2026-12-01", kind: "payment" },
      { amountCents: 1000, occurredAt: "2026-12-05" },
    ]);
    expect(out.totalCents).toBe(-1695);
    expect(out.from?.getDate()).toBe(1);
    expect(out.to?.getDate()).toBe(9);
  });

  it("handles an empty file", () => {
    expect(importedTotals([])).toEqual({ totalCents: 0, from: null, to: null });
  });
});

describe("importIsoRange", () => {
  it("returns the first and last valid day", () => {
    expect(
      importIsoRange([
        { occurredAt: "2026-12-09" },
        { occurredAt: "bad" },
        { occurredAt: "2026-11-24" },
      ]),
    ).toEqual({ from: "2026-11-24", to: "2026-12-09" });
    expect(importIsoRange([])).toBeNull();
  });
});
