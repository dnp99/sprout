import { afterEach, expect, it, vi } from "vitest";
import { persistBalancesHidden, readBalancesHidden } from "./hidden-balances";

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});
it("shows balances until they are hidden, and remembers it", () => {
  expect(readBalancesHidden()).toBe(false);
  persistBalancesHidden(true);
  expect(readBalancesHidden()).toBe(true);
  persistBalancesHidden(false);
  expect(readBalancesHidden()).toBe(false);
});
it("keeps working when storage is blocked", () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("blocked");
  });
  expect(readBalancesHidden()).toBe(false);
});
