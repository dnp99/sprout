import { expect, it } from "vitest";
import { moveGroupCategory } from "@/lib/groups/move-category";
import type { Transaction } from "@/lib/types";
import { canMoveToGroup, moveBlock } from "./move";

it("offers only a person's own expenses", () => {
  const row = { amountCents: -2000, isIncome: false };
  expect(canMoveToGroup(row)).toBe(true);
  expect(canMoveToGroup({ ...row, kind: "expense" })).toBe(true);
  expect(canMoveToGroup({ ...row, kind: "transfer" })).toBe(false);
  expect(canMoveToGroup({ ...row, kind: "payment" })).toBe(false);
  expect(canMoveToGroup({ ...row, amountCents: 2000, kind: "reimbursement" })).toBe(false);
  expect(canMoveToGroup({ ...row, amountCents: 2000, isIncome: true })).toBe(false);
  expect(canMoveToGroup({ ...row, groupLink: {} as Transaction["groupLink"] })).toBe(false);
});

it("says why a selection can't move only when none of it can", () => {
  const own = { amountCents: -2000, isIncome: false };
  const share = { ...own, groupLink: {} as Transaction["groupLink"] };
  const income = { amountCents: 2000, isIncome: true };
  expect(moveBlock([])).toBeUndefined();
  expect(moveBlock([own, share, income])).toBeUndefined();
  expect(moveBlock([share, share])).toBe("inGroup");
  expect(moveBlock([share, income])).toBe("onlyExpenses");
  expect(moveBlock([income])).toBe("onlyExpenses");
});

it("starts from what the group uses, then a category of the same name", () => {
  const categories = [
    { id: "old", name: "Dining", archived: true },
    { id: "dining", name: "Dining ", archived: false },
    { id: "coffee", name: "Coffee", archived: false },
  ];
  expect(moveGroupCategory(categories, "dining", "coffee")).toBe("coffee");
  expect(moveGroupCategory(categories, "dining", undefined)).toBe("dining");
  expect(moveGroupCategory(categories, "Travel", undefined)).toBe("");
  expect(moveGroupCategory(categories, undefined, undefined)).toBe("");
});
