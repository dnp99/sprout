import { describe, expect, it } from "vitest";
import { groupImportId, parseGroupImport } from "./import";
import { groupImportPreflight } from "./import-preview";
import { parseGroupImportPreview } from "./import-review";
import { sproutTemplateMapping } from "@/lib/import/presets/sprout";
import { readCsv } from "@/lib/import/read-csv";
import { resolveImportSource } from "@/lib/import/request";
const key = "00000000-0000-4000-a000-000000000001";
const header = "Date,Description,Amount,Source,Transaction Type,Category\n";
const csv =
  header +
  "2026-10-01,Market,-120,Bank,Expense,Groceries\n2026-10-02,Salary,200,Bank,Income,\n2026-10-03,Card payment,-20,Bank,Transfer,\n2026-10-04,Return,10,Bank,Reimbursement,\n2026-02-30,Invalid,-5,Bank,Expense,";
const previewBody = (extra: Record<string, unknown> = {}) => ({
  csv,
  preset: "sprout",
  payerId: key,
  aiCategorize: false,
  ...extra,
});
const row = {
  sourceId: "0123456789abcdef0123456789abcdef",
  kind: "expense",
  merchant: "Market",
  amountCents: -12000,
  occurredAt: "2026-10-01",
  note: null,
  categoryId: null,
  aiSuggested: false,
};
const finalBody = (
  rows: unknown = [row],
  extra: Record<string, unknown> = {},
): Record<string, unknown> => ({
  rows,
  skipped: 3,
  revision: 0,
  mutationId: key,
  payerId: key,
  settlement: true,
  ...extra,
});

describe("group import preview", () => {
  it("uses the same eligibility as the mapping step, leaving out unlinked credits and invalid dates", () => {
    const input = parseGroupImportPreview(previewBody());
    expect(input.rows.map((r) => r.merchant)).toEqual(["Market", "Salary"]);
    expect(input.skipped).toBe(3);
    const preflight = groupImportPreflight(
      readCsv(csv),
      sproutTemplateMapping,
      {},
      { presetId: "sprout", confidence: "high" },
    );
    expect(preflight.validRows).toBe(input.rows.length);
    expect(preflight.totalRows - preflight.validRows).toBe(input.skipped);
    expect(preflight.invalidRows).toHaveLength(3);
  });
  it("deduplicates within a group and payer while preserving occurrence identity", () => {
    const external = parseGroupImportPreview(previewBody()).rows[0].externalId;
    expect(groupImportId("g", "p", external)).toBe(groupImportId("g", "p", external));
    expect(groupImportId("g", "p", external)).not.toBe(groupImportId("g2", "p", external));
    expect(groupImportId("g", "p", external)).not.toBe(groupImportId("g", null, external));
    const repeated = parseGroupImportPreview(
      previewBody({ csv: csv + "\n2026-10-01,Market,-120,Bank,Expense,Groceries" }),
    );
    expect(repeated.rows[0].externalId).not.toBe(repeated.rows[2].externalId);
  });
  it("explains a wrong-way amount and honours Flip signs on a preset", () => {
    const inverted = header + "2026-10-01,Market,120,Bank,Expense,Groceries";
    const check = groupImportPreflight(
      readCsv(inverted),
      sproutTemplateMapping,
      {},
      { presetId: "sprout", confidence: "high" },
    );
    expect(check.invalidRows).toEqual([{ row: 2, reason: "expense must have a negative amount" }]);
    expect(() => parseGroupImportPreview(previewBody({ csv: inverted }))).toThrow();
    expect(
      parseGroupImportPreview(previewBody({ csv: inverted, flipSigns: true })).rows[0].amountCents,
    ).toBe(-12000);
  });
  it("rejects malformed mappings, unsupported sources, money overflow, and missing payer", () => {
    expect(() => resolveImportSource({ csv, mapping: { date: { column: 42 } } })).toThrow();
    expect(() => parseGroupImportPreview(previewBody({ preset: "nope" }))).toThrow();
    expect(() => parseGroupImportPreview(previewBody({ payerId: undefined }))).toThrow();
    expect(() =>
      parseGroupImportPreview(
        previewBody({ csv: header + "2026-10-01,Overflow,-21474836.48,Bank,Expense," }),
      ),
    ).toThrow();
  });
});

describe("reviewed group rows", () => {
  it("accepts edited rows and keeps their file identity", () => {
    const input = parseGroupImport(
      finalBody([{ ...row, merchant: " Maple Market ", categoryId: key, aiSuggested: true }]),
    );
    expect(input).toMatchObject({ skipped: 3, payer: key, revision: 0 });
    expect(input.rows[0]).toMatchObject({
      sourceId: row.sourceId,
      merchant: "Maple Market",
      amountCents: -12000,
      occurredOn: "2026-10-01",
      note: "",
      categoryId: key,
      aiSuggested: true,
    });
  });
  it.each([
    ["an empty merchant", { merchant: "  " }],
    ["a long merchant", { merchant: "x".repeat(121) }],
    ["a long note", { note: "x".repeat(501) }],
    ["zero", { amountCents: 0 }],
    ["fractional cents", { amountCents: -1.5 }],
    ["a numeric string", { amountCents: "-1200" }],
    ["an overflowing amount", { amountCents: -2147483648 }],
    ["a positive expense", { amountCents: 1200 }],
    ["a negative income", { kind: "income" }],
    ["an unsupported kind", { kind: "reimbursement" }],
    ["an impossible date", { occurredAt: "2026-02-30" }],
    ["a malformed category", { categoryId: "groceries" }],
    ["a category on income", { kind: "income", amountCents: 100, categoryId: key }],
  ])("rejects %s and names the row", (_name, patch) => {
    const good = { ...row, sourceId: "f".repeat(32) };
    expect(() => parseGroupImport(finalBody([good, { ...row, ...patch }]))).toThrow(/^Row 2: /);
  });
  it("rejects a raw CSV, empty or oversized lists, and repeated identities", () => {
    expect(() => parseGroupImport({ ...finalBody(), rows: undefined, csv })).toThrow();
    expect(() => parseGroupImport(finalBody([]))).toThrow();
    expect(() => parseGroupImport(finalBody(Array(5001).fill(row)))).toThrow("5,000");
    expect(() => parseGroupImport(finalBody([row, row]))).toThrow("review this file again");
    expect(() => parseGroupImport(finalBody([{ ...row, sourceId: "x" }]))).toThrow();
    expect(() => parseGroupImport(finalBody([row], { payerId: undefined }))).toThrow();
  });
});
