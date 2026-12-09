import { expect, it } from "vitest";
import type { GroupEntry } from "./dto";
import {
  estimateExpenseSplit,
  transactionSplitBreakdown,
  memberMonthlyShareCents,
} from "./split-breakdown";
import { splitSnapshot } from "./split";

const participants = [
  { memberId: "alex", weight: 6000 },
  { memberId: "taylor", weight: 4000 },
];
const data = {
  members: [
    { id: "alex", name: "Alex", status: "active", role: "owner", userId: null },
    { id: "taylor", name: "Taylor", status: "active", role: "member", userId: null },
  ],
  categories: [
    { id: "dining", name: "Dining", emoji: "🍽️", color: "", archived: false },
    { id: "coffee", name: "Coffee", parentId: "dining", emoji: "☕", color: "", archived: false },
  ],
  splitDefaults: { method: "equal", valid: true, participants: [] },
  categorySplitRules: [{ categoryId: "dining", participants }],
} satisfies Parameters<typeof estimateExpenseSplit>[0];
const expense: GroupEntry = {
  id: "coffee",
  authorId: "alex",
  payerId: "alex",
  categoryId: "coffee",
  kind: "expense",
  amountCents: -10001,
  merchant: "Coffee",
  note: "",
  occurredOn: "2026-12-01",
  refundOf: null,
  settlement: true,
  splitMethod: "equal",
  version: 0,
  voidedAt: null,
  shares: [],
};
const expectedShares = [
  { ...participants[0], amountCents: 6001 },
  { ...participants[1], amountCents: 4000 },
];

it("uses inherited percentages and allocates every cent for drafts and unsplit rows", () => {
  const estimate = { kind: "estimated", shares: expectedShares };
  expect(estimateExpenseSplit(data, expense)).toEqual(estimate);
  expect(transactionSplitBreakdown(data, expense)).toEqual(estimate);
});

it("keeps saved shares after the expense and category rules change", () => {
  const saved = {
    ...expense,
    amountCents: -9000,
    splitResult: {
      snapshot: splitSnapshot(expense, expectedShares),
      review: "pending" as const,
      reviewedVersion: 0,
      calculatedAt: "2026-12-01T00:00:00Z",
    },
  };
  expect(transactionSplitBreakdown({ ...data, categorySplitRules: [] }, saved)).toEqual({
    kind: "saved",
    shares: expectedShares,
  });
});

it("sums the viewer's effective monthly share, estimating unsplit rows", () => {
  // Inherited 60/40 Dining rule on a coffee child → alex 6001, taylor 4000.
  expect(memberMonthlyShareCents(data, [expense], "2026-12", "alex")).toBe(6001);
  expect(memberMonthlyShareCents(data, [expense], "2026-12", "taylor")).toBe(4000);
  // Income is never split; a different month contributes nothing.
  const income: GroupEntry = { ...expense, id: "pay", kind: "income", amountCents: 5000 };
  expect(memberMonthlyShareCents(data, [expense, income], "2026-11", "alex")).toBe(0);
  expect(memberMonthlyShareCents(data, [expense, income], "2026-12", "alex")).toBe(6001);
});

it("suppresses estimates for invalid rules and ineligible drafts", () => {
  const stale = { ...data, members: data.members.slice(0, 1) };
  expect(estimateExpenseSplit(stale, expense)).toBeNull();
  expect(estimateExpenseSplit(data, { ...expense, payerId: null })).toBeNull();
  expect(estimateExpenseSplit(data, { ...expense, kind: "refund" })).toBeNull();
  expect(estimateExpenseSplit(data, { ...expense, kind: "income" })).toBeNull();
});
