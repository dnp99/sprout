import { expect, it } from "vitest";
import { hiddenSelectionCount, toggleSelection } from "./selection";
it("discloses selected records outside search without removing them", () => {
  const selected = new Set(["first", "second"]);
  expect(hiddenSelectionCount(selected, ["second", "third"])).toBe(1);
  expect(hiddenSelectionCount(selected, [])).toBe(2);
  expect(hiddenSelectionCount(selected, ["first", "second"])).toBe(0);
  expect([...selected]).toEqual(["first", "second"]);
});
it("completes a partly selected day, then clears only that day", () => {
  const partial = new Set(["other", "a"]);
  const full = toggleSelection(partial, ["a", "b"]);
  expect([...full]).toEqual(["other", "a", "b"]);
  expect([...toggleSelection(full, ["a", "b"])]).toEqual(["other"]);
  expect([...partial]).toEqual(["other", "a"]);
});
