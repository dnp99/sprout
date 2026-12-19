import { expect, it } from "vitest";
import { summaryNow } from "./summary-day";

// 8:30 pm on Dec 31 in Toronto: the server's UTC clock already says January.
const now = new Date("2027-01-01T01:30:00Z");

it("uses the device's calendar day so the month does not roll over early", () => {
  expect(summaryNow("2026-12-31", now).toISOString()).toBe("2026-12-31T12:00:00.000Z");
});
it("ignores missing, malformed or implausible days", () => {
  for (const value of [null, "", "soon", "2026-13-45", "2026-12-30", "2030-01-01"])
    expect(summaryNow(value, now)).toBe(now);
});
