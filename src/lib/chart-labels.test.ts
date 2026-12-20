import { expect, it } from "vitest";
import { showsPhoneMonthLabel } from "./chart-labels";

const named = (count: number) =>
  Array.from({ length: count }, (_, index) => index).filter((i) => showsPhoneMonthLabel(i, count));

it("names every month in short ranges and alternate months in long ones", () => {
  expect(named(6)).toEqual([0, 1, 2, 3, 4, 5]);
  expect(named(7)).toEqual([0, 2, 4, 6]);
  expect(named(12)).toEqual([1, 3, 5, 7, 9, 11]);
});
