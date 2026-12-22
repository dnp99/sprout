import { describe, expect, it } from "vitest";
import { normalizeMerchant } from "@/lib/import/normalize";
import { rowsToRecategorize, ruleMatches } from "./match";

describe("ruleMatches", () => {
  it("matches on the normalized merchant (case/store-number insensitive)", () => {
    const pattern = normalizeMerchant("Uber Eats");
    expect(ruleMatches("UBER EATS", pattern)).toBe(true);
    expect(ruleMatches("Uber Eats #4821", pattern)).toBe(true); // store number dropped
    expect(ruleMatches("Ubereats", pattern)).toBe(true); // spacing ignored
    expect(ruleMatches("Uber", pattern)).toBe(false);
    expect(ruleMatches("1234", "")).toBe(false);
  });
});

describe("rowsToRecategorize", () => {
  const rows = [
    { id: "a", merchant: "Uber", categoryId: "fun" },
    { id: "b", merchant: "Uber #4821", categoryId: null },
    { id: "c", merchant: "Uber", categoryId: "transport" }, // already there
    { id: "d", merchant: "Lyft", categoryId: "fun" },
  ];
  it("returns the matching rows a rule would change", () => {
    expect(rowsToRecategorize(rows, "UBER", "transport").map((r) => r.id)).toEqual(["a", "b"]);
  });
  it("returns nothing until there is a merchant and a category", () => {
    expect(rowsToRecategorize(rows, "", "transport")).toEqual([]);
    expect(rowsToRecategorize(rows, "UBER", "")).toEqual([]);
  });
});
