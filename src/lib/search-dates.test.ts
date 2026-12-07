import { expect, it } from "vitest";
import { validSearchDate } from "./search-dates";
it("accepts real calendar dates and rejects impossible saved bounds", () => {
  expect(validSearchDate("2024-02-29")).toBe("2024-02-29");
  expect(validSearchDate("2026-02-29")).toBe("");
  expect(validSearchDate("2026-12-31")).toBe("2026-12-31");
  expect(validSearchDate("2026-13-01")).toBe("");
});
