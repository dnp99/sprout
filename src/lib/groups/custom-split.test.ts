import { describe, expect, it } from "vitest";
import { allocate } from "./accounting";
import {
  convertCustomSplit,
  customSplitIssue,
  customWeights,
  sameCustomSplit,
  setCustomValue,
  splitFromWeights,
} from "./custom-split";
import type { CustomSplit, CustomSplitMethod } from "./dto";

const split = (method: CustomSplitMethod, ...values: number[]): CustomSplit => ({
  method,
  values: values.map((value, i) => ({ memberId: ["alex", "taylor", "sam"][i], value })),
});
const values = (s: CustomSplit) => s.values.map((v) => v.value);
const cents = (s: CustomSplit, amount: number) =>
  allocate(amount, customWeights(s)).map((r) => r.amountCents);

describe("custom split rules", () => {
  const ids = ["alex", "taylor", "sam"];
  it("explains each way a split can be unusable", () => {
    expect(customSplitIssue(split("percentage", 3000, 7000), -4000, ids)).toBeNull();
    expect(customSplitIssue(split("percentage", 3000, 5500), -4000, ids)).toBe("total");
    expect(customSplitIssue(split("amount", 1200, 2800), -4000, ids)).toBeNull();
    expect(customSplitIssue(split("amount", 1200, 2800), -4500, ids)).toBe("amountMismatch");
    expect(customSplitIssue(split("shares", 1, 2), -4000, ids)).toBeNull();
    expect(customSplitIssue(split("shares", 0, 0), -4000, ids)).toBe("empty");
  });
  it("flags a departed member only when they still owe part of it", () => {
    expect(customSplitIssue(split("percentage", 3000, 7000), -4000, ["alex"])).toBe("formerMember");
    expect(customSplitIssue(split("percentage", 10000, 0), -4000, ["alex"])).toBeNull();
  });
  it("conserves every cent in each method, including zero shares", () => {
    expect(cents(split("percentage", 3000, 7000), 4001)).toEqual([1200, 2801]);
    expect(cents(split("shares", 1, 2), 1000)).toEqual([333, 667]);
    expect(cents(split("amount", 1201, 2800), 4001)).toEqual([1201, 2800]);
    expect(cents(split("percentage", 0, 10000), 4001)).toEqual([0, 4001]);
  });
});

describe("custom split editing", () => {
  it("keeps the same split when switching methods", () => {
    const amount = convertCustomSplit(split("percentage", 3000, 7000), "amount", -4000);
    expect(values(amount)).toEqual([1200, 2800]);
    const shares = convertCustomSplit(amount, "shares", -4000);
    expect(values(shares)).toEqual([3, 7]);
    expect(values(convertCustomSplit(shares, "percentage", -4000))).toEqual([3000, 7000]);
  });
  it("falls back to percent parts when there is no small exact ratio", () => {
    expect(values(convertCustomSplit(split("amount", 1200, 2801), "shares", -4001))).toEqual([
      3, 7,
    ]);
  });
  it("scales dollar amounts to a changed total and treats all zeros as equal", () => {
    expect(values(convertCustomSplit(split("amount", 1200, 2800), "amount", -4500))).toEqual([
      1350, 3150,
    ]);
    expect(values(splitFromWeights([{ memberId: "alex", weight: 0 }], "shares", 0))).toEqual([1]);
    expect(values(convertCustomSplit(split("amount", 0, 0), "amount", -500))).toEqual([250, 250]);
    expect(values(convertCustomSplit(split("shares", 1, 2), "amount", 0))).toEqual([0, 0]);
  });
  it("fills the other half of a pair, but never guesses for three members or parts", () => {
    expect(values(setCustomValue(split("percentage", 5000, 5000), "alex", 3000, -4000))).toEqual([
      3000, 7000,
    ]);
    expect(values(setCustomValue(split("amount", 2000, 2000), "taylor", 9999, -4000))).toEqual([
      0, 4000,
    ]);
    expect(values(setCustomValue(split("shares", 1, 1), "alex", 3, -4000))).toEqual([3, 1]);
    expect(
      values(setCustomValue(split("percentage", 4000, 3000, 3000), "alex", 2000, -4000)),
    ).toEqual([2000, 3000, 3000]);
    expect(values(setCustomValue(split("shares", 1, 1), "alex", NaN, 0))).toEqual([0, 1]);
  });
  it("compares by member, not by order", () => {
    const a = split("shares", 1, 2);
    expect(sameCustomSplit(a, { ...a, values: [...a.values].reverse() })).toBe(true);
    expect(sameCustomSplit(a, split("shares", 2, 1))).toBe(false);
    expect(sameCustomSplit(null, undefined)).toBe(true);
    expect(sameCustomSplit(a, null)).toBe(false);
  });
});
