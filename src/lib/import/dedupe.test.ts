import { describe, expect, it } from "vitest";
import { assignExternalIds, externalId } from "./dedupe";

const base = {
  occurredAt: "2026-06-01",
  merchant: "Uber Eats",
  amountCents: -2774,
  sourceAccount: "Chequing",
  occurrence: 0,
};

describe("externalId", () => {
  it("is deterministic and case-insensitive on merchant/account", () => {
    expect(externalId(base)).toBe(
      externalId({ ...base, merchant: "UBER EATS", sourceAccount: "chequing" }),
    );
  });

  it("differs by occurrence so same-day identical charges are preserved", () => {
    expect(externalId(base)).not.toBe(externalId({ ...base, occurrence: 1 }));
  });

  it("differs when amount or date changes", () => {
    expect(externalId(base)).not.toBe(externalId({ ...base, amountCents: -2775 }));
    expect(externalId(base)).not.toBe(externalId({ ...base, occurredAt: "2026-06-02" }));
  });
});

describe("assignExternalIds", () => {
  const row = (over: Partial<Omit<typeof base, "occurrence">> = {}) => {
    const { occurrence: _o, ...rest } = base;
    return { ...rest, ...over };
  };

  it("gives same-key duplicates distinct ids via the occurrence counter", () => {
    const [a, b] = assignExternalIds([row(), row()]);
    expect(a.externalId).not.toBe(b.externalId);
  });

  it("is idempotent — the same rows recompute to the same ids", () => {
    const rows = [row(), row({ merchant: "Whole Foods" })];
    expect(assignExternalIds(rows).map((r) => r.externalId)).toEqual(
      assignExternalIds(rows).map((r) => r.externalId),
    );
  });

  it("recomputes a new id when an edited field changes the dedupe key", () => {
    const [before] = assignExternalIds([row()]);
    const [afterAmount] = assignExternalIds([row({ amountCents: -7000 })]);
    const [afterMerchant] = assignExternalIds([row({ merchant: "Trader Joe's" })]);
    const [afterDate] = assignExternalIds([row({ occurredAt: "2026-06-02" })]);
    expect(afterAmount.externalId).not.toBe(before.externalId);
    expect(afterMerchant.externalId).not.toBe(before.externalId);
    expect(afterDate.externalId).not.toBe(before.externalId);
  });
});
