import { expect, it } from "vitest";
import { moveGroupCategory } from "@/lib/groups/move-category";
import type { Transaction } from "@/lib/types";
import { canMoveToGroup } from "./move";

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
