import { expect, it } from "vitest";
import { pieSlices } from "./pie-slices";

const rows = [
  { key: "a", cents: 5000 },
  { key: "b", cents: 3000 },
  { key: "c", cents: 1500 },
  { key: "d", cents: 500 },
];

it("names the largest rows and closes the circle with the rest", () => {
  expect(pieSlices(rows, 2)).toEqual([
    { key: "a", cents: 5000, start: 0, share: 0.5 },
    { key: "b", cents: 3000, start: 0.5, share: 0.3 },
    { key: null, cents: 2000, start: 0.8, share: 0.2 },
  ]);
  expect(pieSlices(rows, 4).map((slice) => slice.key)).toEqual(["a", "b", "c", "d"]);
});

it("leaves out rows without spending", () => {
  expect(pieSlices([rows[0], { key: "refund", cents: -900 }], 6)).toEqual([
    { key: "a", cents: 5000, start: 0, share: 1 },
  ]);
  expect(pieSlices([], 6)).toEqual([]);
});
