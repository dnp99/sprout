import { describe, expect, it } from "vitest";
import {
  groupHistory,
  learnedMerchants,
  merchantCategorizer,
  outdatedRules,
  personalHistory,
} from "./history";

/** Newest first, one categorized expense per category id given. */
const choices = (merchant: string, ...ids: string[]) =>
  ids.map((categoryId) => ({ merchant, categoryId }));
const usual = (...ids: string[]) =>
  learnedMerchants(choices("Maple Market", ...ids)).get("MAPLEMARKET")?.categoryId;

describe("learnedMerchants", () => {
  it("needs two thirds of the choices to agree", () => {
    expect(usual("food")).toBe("food");
    expect(usual("food", "gifts")).toBeUndefined();
    expect(usual("food", "gifts", "food")).toBe("food");
    expect(usual("food", "food", "food", "gifts", "gifts")).toBeUndefined();
    expect(usual("food", "food", "gifts", "food", "food")).toBe("food");
  });

  it("only looks at the last five, so a new habit replaces an old one", () => {
    expect(usual("travel", "travel", "travel", "travel", "bus", "bus", "bus", "bus")).toBe(
      "travel",
    );
  });

  it("groups spellings of one merchant and shows the latest", () => {
    const learned = learnedMerchants([
      ...choices("Maple Market #12", "food"),
      ...choices("MAPLEMARKET", "food"),
    ]);
    expect([...learned.values()]).toEqual([
      { pattern: "MAPLEMARKET", label: "Maple Market #12", categoryId: "food" },
    ]);
  });
});

describe("history sources", () => {
  it("keeps only Personal expenses that show the person's own choice, newest first", () => {
    const row = {
      merchant: "Maple Market",
      categoryId: "food",
      amountCents: -500,
      occurredAt: "2026-10-01T12:00:00.000Z",
    };
    expect(
      personalHistory([
        { ...row, merchant: "Old" },
        { ...row, merchant: "New", occurredAt: "2026-10-03T12:00:00.000Z" },
        // Same day as "New": the time of a capture must not outrank creation order.
        {
          ...row,
          merchant: "Newest",
          occurredAt: "2026-10-03T01:00:00.000Z",
          createdAt: "2026-10-04T00:00:00.000Z",
        },
        { ...row, merchant: "Refund", amountCents: 500 },
        { ...row, merchant: "Transfer", excludeFromBudget: true },
        { ...row, merchant: "No category", categoryId: null },
        { ...row, merchant: "Group share", groupLink: { groupId: "g" } },
      ]).map((r) => r.merchant),
    ).toEqual(["Newest", "New", "Old"]);
  });

  it("leaves out group income, refunds, voided entries and archived categories", () => {
    const row = {
      merchant: "Kept",
      categoryId: "food",
      kind: "expense",
      occurredOn: "2026-10-01",
      voidedAt: null,
    };
    const categories = [
      { id: "food", archived: false },
      { id: "old", archived: true },
    ];
    expect(
      groupHistory(
        [
          row,
          { ...row, merchant: "Refund", kind: "refund" },
          { ...row, merchant: "Income", kind: "income" },
          { ...row, merchant: "Voided", voidedAt: "2026-10-02" },
          { ...row, merchant: "Archived", categoryId: "old" },
        ],
        categories,
      ).map((r) => r.merchant),
    ).toEqual(["Kept"]);
  });
});

describe("outdatedRules", () => {
  const rules = [{ pattern: "MAPLE MARKET", categoryId: "food" }];
  const now = (...ids: string[]) =>
    outdatedRules(rules, choices("Maple Market", ...ids)).get("MAPLE MARKET");
  it("speaks up only when the last three choices agree on something else", () => {
    expect(now("gifts", "gifts", "gifts", "food")).toBe("gifts");
    expect(now("gifts", "gifts")).toBeUndefined();
    expect(now("gifts", "food", "gifts")).toBeUndefined();
    expect(now("food", "food", "food")).toBeUndefined();
  });
});

describe("merchantCategorizer", () => {
  const known = merchantCategorizer(
    [
      { pattern: "MAPLE MARKET", categoryId: "food" },
      { pattern: "CORNER SHOP", categoryId: null },
    ],
    [
      ...choices("Maple Market", "gifts", "gifts", "gifts"),
      ...choices("Corner Shop", "home"),
      ...choices("Everything Store", "home", "gifts"),
    ],
  );
  it("puts a rule before history, and leaves mixed or new merchants to AI", () => {
    expect(known("maple market #4")).toEqual({ categoryId: "food", source: "rule" });
    // A rule whose category was deleted has no answer, so history is used.
    expect(known("Corner Shop")).toEqual({ categoryId: "home", source: "history" });
    expect(known("Everything Store")).toBeNull();
    expect(known("Brand New")).toBeNull();
    expect(known("1234")).toBeNull();
  });

  it("matches different spellings, preferring a rule with the exact one", () => {
    const lookup = merchantCategorizer(
      [
        { pattern: "FARM BOY", categoryId: "food" },
        { pattern: "FARMBOY", categoryId: "home" },
        { pattern: "CORNER CAFE", categoryId: "fun" },
      ],
      [...choices("Maple Gym", "health"), ...choices("maplegym", "health")],
      [{ pattern: "MAPLEGYM", categoryId: "old" }],
    );
    expect(lookup("Farm Boy #2")?.categoryId).toBe("food");
    expect(lookup("farmboy")?.categoryId).toBe("home");
    expect(lookup("CornerCafé")?.categoryId).toBe("fun");
    expect(lookup("Maple-Gym")).toEqual({ categoryId: "health", source: "history" });
  });

  it("falls back to an earlier automatic answer only where nothing newer exists", () => {
    const earlier = ["MAPLE GYM", "MAPLE MARKET", "HARBOUR AIR", "EVERYTHING STORE"].map(
      (pattern) => ({ pattern, categoryId: "old" }),
    );
    const lookup = merchantCategorizer(
      [{ pattern: "MAPLE MARKET", categoryId: "food" }],
      [...choices("Harbour Air", "travel"), ...choices("Everything Store", "home", "gifts")],
      [...earlier, { pattern: "NO CATEGORY", categoryId: null }],
    );
    expect(lookup("Maple Gym #3")).toEqual({ categoryId: "old", source: "history" });
    expect(lookup("Maple Market")?.categoryId).toBe("food");
    expect(lookup("Harbour Air")?.categoryId).toBe("travel");
    // Mixed choices still beat a stale guess, so this one goes to AI.
    expect(lookup("Everything Store")).toBeNull();
    expect(lookup("No Category")).toBeNull();
  });
});
