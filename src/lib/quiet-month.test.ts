import { expect, it } from "vitest";
import { quietMonth } from "./quiet-month";

const today = "2026-12-29";

it("says nothing about a month with a record", () => {
  expect(quietMonth(["2026-11-03T12:00:00Z"], "2026-11", today)).toBeNull();
});

it("points to the latest month with records, up to today", () => {
  const dates = ["2026-12-10", "2026-08-02", "2027-02-01"];
  expect(quietMonth(dates, "2026-11", today)).toEqual({
    when: "past",
    recordedMonth: "2026-12",
    hasEarlier: true,
  });
  expect(quietMonth(dates, "2026-07", today)).toMatchObject({ hasEarlier: false });
  expect(quietMonth(dates, "2027-01", today)).toMatchObject({ when: "future" });
  // Only records dated ahead: they are still somewhere to go.
  expect(quietMonth(["2027-02-01"], "2026-12", today)).toEqual({
    when: "current",
    recordedMonth: "2027-02",
    hasEarlier: false,
  });
});

it("has nowhere to point in a new ledger", () => {
  expect(quietMonth([], "2026-12", today)).toEqual({
    when: "current",
    recordedMonth: null,
    hasEarlier: false,
  });
});
