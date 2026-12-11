import { describe, expect, it } from "vitest";
import { validateEditedRows } from "./edited-rows";

const owned = new Set(["cat-groceries", "cat-dining"]);
const sources = new Set(["src-salary"]);

const row = (over: Record<string, unknown> = {}) => ({
  merchant: "Whole Foods",
  amountCents: -6420,
  occurredAt: "2026-06-01",
  kind: "expense",
  excludeFromBudget: false,
  categoryId: "cat-groceries",
  incomeSourceId: null,
  sourceCategory: "Groceries",
  sourceAccount: "Chequing",
  note: null,
  ...over,
});

const validate = (body: unknown) => validateEditedRows(body, owned, sources);

describe("validateEditedRows", () => {
  it("accepts a well-formed row and shapes it for persistence", () => {
    const result = validate({ rows: [row()] });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.rows[0]).toMatchObject({
      row: {
        merchant: "Whole Foods",
        amountCents: -6420,
        occurredAt: "2026-06-01",
        kind: "expense",
      },
      categoryId: "cat-groceries",
      incomeSourceId: null,
    });
  });

  it("rejects a non-array or empty rows payload", () => {
    expect(validate({ rows: "nope" }).ok).toBe(false);
    expect(validate({ rows: [] }).ok).toBe(false);
    expect(validate({}).ok).toBe(false);
  });

  it("rejects a categoryId the user does not own", () => {
    const result = validate({ rows: [row({ categoryId: "cat-someone-else" })] });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors[0]).toMatch(/categoryId does not belong/);
  });

  it("rejects an income source the user does not own", () => {
    const result = validate({
      rows: [row({ kind: "income", amountCents: 1000, incomeSourceId: "src-other" })],
    });
    expect(result.ok).toBe(false);
  });

  it("rejects non-integer, zero, and out-of-range amounts", () => {
    expect(validate({ rows: [row({ amountCents: 10.5 })] }).ok).toBe(false);
    expect(validate({ rows: [row({ amountCents: 0 })] }).ok).toBe(false);
    expect(validate({ rows: [row({ amountCents: 2_000_000_000_00 })] }).ok).toBe(false);
  });

  it("rejects an invalid date and an unknown kind", () => {
    expect(validate({ rows: [row({ occurredAt: "2026-02-30" })] }).ok).toBe(false);
    expect(validate({ rows: [row({ kind: "wobble" })] }).ok).toBe(false);
  });

  it("rejects an over-long merchant", () => {
    expect(validate({ rows: [row({ merchant: "x".repeat(121) })] }).ok).toBe(false);
  });

  it("drops an income source on a non-income row rather than failing", () => {
    const result = validate({ rows: [row({ incomeSourceId: "src-salary" })] }); // kind expense
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.rows[0].incomeSourceId).toBeNull();
  });

  it("teaches a merchant rule from each confirmed, non-excluded category", () => {
    const result = validate({
      rows: [
        row({ merchant: "Whole Foods", categoryId: "cat-groceries" }),
        row({ merchant: "Dishoom", categoryId: "cat-dining" }),
        row({ merchant: "Transfer", categoryId: "cat-groceries", excludeFromBudget: true }),
        row({ merchant: "Mystery", categoryId: null }),
      ],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    // Only the two categorized, non-excluded rows produce rules.
    expect(result.merchantRules).toHaveLength(2);
    expect(result.merchantRules.map((r) => r.categoryId).sort()).toEqual([
      "cat-dining",
      "cat-groceries",
    ]);
  });

  it("dedupes merchant rules by pattern, last confirmed category winning", () => {
    const result = validate({
      rows: [
        row({ merchant: "Amazon", categoryId: "cat-groceries" }),
        row({ merchant: "AMAZON", categoryId: "cat-dining" }),
      ],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.merchantRules).toHaveLength(1);
    expect(result.merchantRules[0].categoryId).toBe("cat-dining");
  });

  it("allows a null category (imported uncategorized)", () => {
    expect(validate({ rows: [row({ categoryId: null })] }).ok).toBe(true);
  });
});
