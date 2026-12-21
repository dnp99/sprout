import { describe, expect, it } from "vitest";
import { lockedFieldChanges } from "./locked";

const before = {
  amountCents: -4000,
  occurredAt: new Date("2026-03-14T00:00:00.000Z"),
  kind: "expense",
};

describe("lockedFieldChanges", () => {
  it("allows edits that keep the share, day and kind", () => {
    expect(
      lockedFieldChanges(before, {
        amountCents: -4000,
        occurredAt: "2026-03-14T12:00:00.000Z",
        kind: "expense",
      }),
    ).toEqual([]);
  });

  it("allows an edit that omits the date", () => {
    expect(lockedFieldChanges(before, { amountCents: -4000, kind: "expense" })).toEqual([]);
  });

  it("reports a changed amount, day and kind", () => {
    expect(
      lockedFieldChanges(before, {
        amountCents: 4000,
        occurredAt: "2026-03-15T12:00:00.000Z",
        kind: "income",
      }),
    ).toEqual(["amountCents", "occurredAt", "kind"]);
  });
});
