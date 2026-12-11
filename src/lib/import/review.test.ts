import { describe, expect, it } from "vitest";
import { buildReviewRows } from "./review";
import type { DerivedRow } from "./types";
import type { ReconcileCandidate } from "./reconcile";

const derived = (
  over: Partial<DerivedRow["row"]> = {},
  rest: Partial<DerivedRow> = {},
): DerivedRow => ({
  row: {
    occurredAt: "2026-06-01",
    merchant: "Whole Foods",
    amountCents: -6420,
    sourceCategory: "Groceries",
    sourceTransactionType: null,
    sourceIncome: null,
    sourceAccount: "Chequing",
    note: null,
    kind: "expense",
    excludeFromBudget: false,
    ...over,
  },
  categoryId: "cat-groceries",
  categorySource: "explicit",
  incomeSourceId: null,
  ...rest,
});

describe("buildReviewRows", () => {
  it("flattens a derived row and carries its category suggestion + provenance", () => {
    const [r] = buildReviewRows([derived()], []);
    expect(r).toMatchObject({
      merchant: "Whole Foods",
      amountCents: -6420,
      occurredAt: "2026-06-01",
      kind: "expense",
      suggestedCategoryId: "cat-groceries",
      categorySource: "explicit",
      duplicate: false,
    });
    expect(r.clientId).toHaveLength(32); // the recomputed dedupe id
  });

  it("gives same-key duplicate rows distinct clientIds", () => {
    const rows = buildReviewRows([derived(), derived()], []);
    expect(rows[0].clientId).not.toBe(rows[1].clientId);
  });

  it("flags a row that a prior capture would reconcile away", () => {
    const captures: ReconcileCandidate[] = [
      { id: "cap1", amountCents: -6420, occurredAt: "2026-06-01" },
    ];
    const [r] = buildReviewRows([derived()], captures);
    expect(r.duplicate).toBe(true);
  });

  it("consumes each capture once — two identical rows don't both collapse onto one capture", () => {
    const captures: ReconcileCandidate[] = [
      { id: "cap1", amountCents: -6420, occurredAt: "2026-06-01" },
    ];
    const rows = buildReviewRows([derived(), derived()], captures);
    expect(rows.filter((r) => r.duplicate)).toHaveLength(1);
  });
});
