import { expect, it } from "vitest";
import { appendAmountKey, typedAmountKeys } from "./amount-entry";

it("builds integer cents and removes one digit at a time", () => {
  expect(["1", "2", "3", "4"].reduce(appendAmountKey, 0)).toBe(1234);
  expect(appendAmountKey(1234, "back")).toBe(123);
  expect(appendAmountKey(50, "00")).toBe(5000);
  expect(appendAmountKey(0, "back")).toBe(0);
});
it("caps appended digits without changing an existing larger amount on invalid input", () => {
  expect(appendAmountKey(9_999_999, "9")).toBe(9_999_999);
  expect(appendAmountKey(9_999_999, "00")).toBe(9_999_999);
  for (const key of [".", "-1", "10", "x", ""]) expect(appendAmountKey(123, key)).toBe(123);
});

it("reads the keys behind an edit that came without key events", () => {
  const edit = { before: "$0.04", after: "$0.042" };
  expect(typedAmountKeys({ ...edit, inputType: "insertText", data: "2" })).toEqual(["2"]);
  // A composing keyboard resends the whole word; only the new digit counts.
  expect(typedAmountKeys({ ...edit, inputType: "insertCompositionText", data: "42" })).toEqual([
    "2",
  ]);
  expect(
    typedAmountKeys({ before: "$4.20", after: "$4.2", inputType: "deleteContentBackward" }),
  ).toEqual(["back"]);
  expect(typedAmountKeys({ ...edit, inputType: "insertFromPaste", data: null })).toEqual([]);
  expect(
    typedAmountKeys({ before: "$0.04", after: "$0.04x", inputType: "insertText", data: "x" }),
  ).toEqual([]);
});
