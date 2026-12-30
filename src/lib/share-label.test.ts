import { expect, it } from "vitest";
import { shareLabel } from "./share-label";

it("keeps one decimal for small shares only", () => {
  expect([39.4, 9.96, 5, 0.58, 0.04, 0].map((pct) => shareLabel(pct, "en-CA"))).toEqual([
    "39%",
    "10%",
    "5%",
    "0.6%",
    "<0.1%",
    "0%",
  ]);
  expect(shareLabel(0.58, "fr-CA")).toBe("0,6%");
});
