import { describe, expect, it } from "vitest";
import type { GroupEntry } from "@/lib/groups/dto";
import { splitSnapshot } from "@/lib/groups/split";
import {
  memberShareBasis,
  membersToAutoAdd,
  personalAmountCents,
  personalCopyDraft,
  resolvePersonalCategory,
  syncLinkedCopy,
} from "./share";

const participants = [
  { memberId: "alex", weight: 6000 },
  { memberId: "taylor", weight: 4000 },
];
const rules = {
  members: [
    { id: "alex", name: "Alex", status: "active", role: "owner", userId: "u-alex" },
    { id: "taylor", name: "Taylor", status: "active", role: "member", userId: "u-taylor" },
  ],
  categories: [
    { id: "food", name: "Groceries", emoji: "🛒", color: "", archived: false },
    { id: "fun", name: "Fun", emoji: "🎉", color: "", archived: false },
  ],
  splitDefaults: { method: "equal", valid: true, participants: [] },
  categorySplitRules: [{ categoryId: "food", participants }],
} satisfies Parameters<typeof memberShareBasis>[0];

const expense: GroupEntry = {
  id: "costco",
  authorId: "alex",
  payerId: "alex",
  categoryId: "food",
  kind: "expense",
  amountCents: -10001,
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
const refund = (id: string, cents: number, on = "2026-12-03"): GroupEntry => ({
  ...expense,
  id,
  kind: "refund",
  amountCents: cents,
  refundOf: expense.id,
  occurredOn: on,
});

describe("memberShareBasis", () => {
  it("estimates the member's consumed share with odd cents conserved", () => {
    expect(memberShareBasis(rules, [expense], "costco", "alex")).toEqual({
      totalCents: 10001,
      shareCents: 6001,
      refundShareCents: 0,
      weight: 6000,
      source: "estimate",
    });
    expect(memberShareBasis(rules, [expense], "costco", "taylor")?.shareCents).toBe(4000);
  });

  it("prefers the saved Split & settle result over today's rules", () => {
    const saved: GroupEntry = {
      ...expense,
      splitResult: {
        snapshot: splitSnapshot(expense, [
          { memberId: "alex", amountCents: 5001, weight: 5000 },
          { memberId: "taylor", amountCents: 5000, weight: 5000 },
        ]),
        review: "current",
        reviewedVersion: 0,
        calculatedAt: "2026-12-02T00:00:00.000Z",
      },
    };
    expect(memberShareBasis(rules, [saved], "costco", "taylor")).toMatchObject({
      shareCents: 5000,
      source: "saved",
    });
  });

  it("includes shared-funds expenses using the same weights", () => {
    const shared = { ...expense, payerId: null, settlement: false };
    expect(memberShareBasis(rules, [shared], "costco", "taylor")?.shareCents).toBe(4000);
  });

  it("nets refunds with Split & settle's capacity caps", () => {
    const entries = [expense, refund("r1", 1000), refund("r2", 9001, "2026-12-04")];
    const basis = memberShareBasis(rules, entries, "costco", "taylor")!;
    expect(basis.refundShareCents).toBe(4000);
    expect(personalAmountCents(basis)).toBe(0);
    const partial = memberShareBasis(rules, [expense, refund("r1", 1000)], "costco", "taylor")!;
    expect(personalAmountCents(partial)).toBe(-3600);
  });

  it("ignores voided refunds and returns null for voided or non-expense records", () => {
    const voidedRefund = { ...refund("r1", 1000), voidedAt: "2026-12-05T00:00:00Z" };
    expect(
      memberShareBasis(rules, [expense, voidedRefund], "costco", "alex")?.refundShareCents,
    ).toBe(0);
    expect(memberShareBasis(rules, [{ ...expense, voidedAt: "x" }], "costco", "alex")).toBeNull();
    expect(memberShareBasis(rules, [refund("r1", 10)], "r1", "alex")).toBeNull();
  });

  it("returns null when split rules are invalid for the current membership", () => {
    const broken = {
      ...rules,
      categorySplitRules: [{ categoryId: "food", participants: [participants[0]] }],
    };
    expect(memberShareBasis(broken, [expense], "costco", "alex")).toBeNull();
  });
});

describe("personalCopyDraft", () => {
  it("stores a negative share on the group date at UTC noon", () => {
    const basis = memberShareBasis(rules, [expense], "costco", "taylor")!;
    expect(personalCopyDraft(expense, basis, "Maple House")).toEqual({
      merchant: "Costco",
      amountCents: -4000,
      occurredAt: new Date("2026-12-01T12:00:00.000Z"),
    });
  });
});

it("falls back to the group name when the record has no description", () => {
  const basis = memberShareBasis(rules, [expense], "costco", "taylor")!;
  expect(personalCopyDraft({ ...expense, merchant: "  " }, basis, "Maple House").merchant).toBe(
    "Maple House",
  );
});

describe("resolvePersonalCategory", () => {
  const personal = [
    { id: "p-groceries", name: "groceries " },
    { id: "p-misc", name: "Misc" },
  ];
  const food = { id: "food", name: "Groceries" };
  it("uses remembered → same name → default → uncategorized", () => {
    expect(resolvePersonalCategory(food, { food: "p-misc" }, null, personal)).toBe("p-misc");
    expect(resolvePersonalCategory(food, {}, "p-misc", personal)).toBe("p-groceries");
    expect(resolvePersonalCategory({ id: "x", name: "Pets" }, {}, "p-misc", personal)).toBe(
      "p-misc",
    );
    expect(resolvePersonalCategory(null, {}, null, personal)).toBeNull();
  });
  it("never returns a category the member doesn't own", () => {
    expect(resolvePersonalCategory(food, { food: "someone-else" }, "gone", [])).toBeNull();
  });
});

describe("syncLinkedCopy", () => {
  const basis = memberShareBasis(rules, [expense], "costco", "taylor")!;
  const copy = personalCopyDraft(expense, basis, "Maple House");
  const link = { detachedAt: null, shareBasis: basis };

  it("skips unchanged, detached and unlinked copies", () => {
    expect(syncLinkedCopy(link, copy, expense, basis, "Maple House")).toEqual({ type: "skip" });
    const edited = { ...expense, amountCents: -20000 };
    const next = memberShareBasis(rules, [edited], "costco", "taylor");
    expect(
      syncLinkedCopy({ ...link, detachedAt: new Date() }, copy, edited, next, "Maple House").type,
    ).toBe("skip");
    expect(syncLinkedCopy(link, copy, undefined, null, "Maple House").type).toBe("skip");
  });

  it("updates amount, date and merchant from the group record", () => {
    const edited = { ...expense, amountCents: -20000, merchant: "Costco Wholesale" };
    const next = memberShareBasis(rules, [edited], "costco", "taylor");
    const action = syncLinkedCopy(link, copy, edited, next, "Maple House");
    expect(action).toMatchObject({
      type: "update",
      values: { amountCents: -8000, merchant: "Costco Wholesale" },
    });
  });

  it("deletes on void and keeps the last amount when rules are invalid", () => {
    expect(
      syncLinkedCopy(link, copy, { ...expense, voidedAt: "x" }, null, "Maple House").type,
    ).toBe("delete");
    expect(syncLinkedCopy(link, copy, expense, null, "Maple House").type).toBe("skip");
  });
});

describe("membersToAutoAdd", () => {
  it("adds only other active members whose own setting allows it", () => {
    const members = [
      ...rules.members,
      { id: "sam", status: "left", userId: "u-sam" },
      { id: "jo", status: "active", userId: "u-jo" },
    ];
    expect(membersToAutoAdd(expense, members, { jo: { addFromOthers: false } })).toEqual([
      { memberId: "taylor", userId: "u-taylor" },
    ]);
    expect(membersToAutoAdd({ ...expense, kind: "income" }, members, {})).toEqual([]);
  });
});
