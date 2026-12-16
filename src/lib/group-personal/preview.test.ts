import { expect, it } from "vitest";
import type { GroupEntry, GroupSnapshot } from "@/lib/groups/dto";
import { previewExpenseShare, previewRefundEffect } from "./preview";

const data = {
  group: {
    id: "g",
    name: "Maple House",
    revision: 0,
    archivedAt: null,
    memberId: "taylor",
    role: "member",
  },
  members: [
    { id: "alex", name: "Alex", status: "active", role: "owner", userId: "a" },
    { id: "taylor", name: "Taylor", status: "active", role: "member", userId: "t" },
  ],
  categories: [{ id: "food", name: "Groceries", emoji: "🛒", color: "", archived: false }],
  splitDefaults: { method: "equal", valid: true, participants: [] },
  categorySplitRules: [
    {
      categoryId: "food",
      participants: [
        { memberId: "alex", weight: 6000 },
        { memberId: "taylor", weight: 4000 },
      ],
    },
  ],
  entries: [],
  personal: { prefs: {} as never, linkedEntryIds: ["costco"], categoryMaps: {} },
} as unknown as GroupSnapshot;

const draft = {
  kind: "expense",
  cents: 10000,
  categoryId: "food",
  payerId: "alex",
  occurredOn: "2026-12-01",
  merchant: "Costco",
};

it("previews the member's share of a new expense", () => {
  expect(previewExpenseShare(data, draft, null)).toMatchObject({ shareCents: 4000, weight: 4000 });
  expect(previewExpenseShare(data, { ...draft, kind: "income" }, null)).toBeNull();
});

it("previews how a refund lowers a linked copy, only when linked", () => {
  const original: GroupEntry = {
    id: "costco",
    authorId: "alex",
    payerId: "alex",
    categoryId: "food",
    kind: "expense",
    amountCents: -10000,
    merchant: "Costco",
    note: "",
    occurredOn: "2026-12-01",
    refundOf: null,
    settlement: true,
    splitMethod: "equal",
    version: 0,
    voidedAt: null,
    shares: [],
  };
  const withOriginal = { ...data, entries: [original] };
  expect(previewRefundEffect(withOriginal, original, 1000, null)).toBe(400);
  expect(previewRefundEffect(withOriginal, { ...original, id: "other" }, 1000, null)).toBeNull();
});
