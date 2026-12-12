import { describe, expect, it } from "vitest";
import {
  displayMerchant,
  groupRowsByDay,
  importDateRange,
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
