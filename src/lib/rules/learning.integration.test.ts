import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { closeDb, getDb } from "@/db";
import { categories, groupEntries, merchantRules, transactions } from "@/db/schema";
import { reviewedImport } from "@/lib/groups/import-test-support";
import { importGroup } from "@/lib/groups/import";
import { parseGroupImportPreview, previewGroupImport } from "@/lib/groups/import-review";
import { entry, fixture, mutate, snapshot, user } from "@/lib/groups/integration-fixtures";
import { categorizeMerchants } from "@/lib/import/ai-categorize";
import { persistResolvedRows, previewImport } from "@/lib/import/run";
import { resolveMerchantCategory } from "@/lib/ingest/resolve";
import { categorizeBacklog } from "@/lib/transactions/backlog";
import { applyCategoryToMerchant } from "@/lib/transactions/repository";
import { applyRuleToExisting, listRules, updateRule, upsertManualRule } from "./repository";

/** Personal and groups must learn the same way, each only from its own ledger. */
vi.mock("@/lib/import/ai-categorize", () => ({ categorizeMerchants: vi.fn() }));
const ai = vi.mocked(categorizeMerchants);
const url = process.env.GROUP_TEST_DATABASE_URL;

describe.skipIf(!url)("learning categories from past transactions", () => {
  beforeAll(async () => {
    if (!url || !/^\/sprout_groups_test_\d+$/.test(new URL(url).pathname))
      throw Error("Refusing non-test database");
    await closeDb();
    process.env.DATABASE_URL = url;
  });
  afterAll(closeDb);
  beforeEach(() => {
    ai.mockReset();
    ai.mockResolvedValue(new Map());
  });

  async function personal() {
    const userId = await user();
    const [travel, food] = await getDb()
      .insert(categories)
      .values(
        ["Travel", "Food"].map((name) => ({
          userId,
          name,
          emoji: "🧾",
          color: "#888888",
          monthlyBudgetCents: 0,
        })),
      )
      .returning();
    const spend = (merchant: string, categoryId: string | null, extra = {}) =>
      getDb()
        .insert(transactions)
        .values({
          userId,
          merchant,
          categoryId,
          amountCents: -500,
          occurredAt: new Date("2026-10-01T12:00:00Z"),
          ...extra,
        });
    return { userId, travel: travel.id, food: food.id, spend };
  }
  const mapping = {
    name: "test",
    date: { column: "Date" },
    merchant: { column: "Merchant" },
    amount: { mode: "signed" as const, column: "Amount" },
  };
  const csv = (...merchants: string[]) =>
    ["Date,Merchant,Amount", ...merchants.map((m) => `2026-10-05,${m},-10`)].join("\n");
  const review = async (userId: string, file: string) =>
    (await previewImport(userId, file, mapping, {}, { aiCategorize: true })).rows.map((r) => [
      r.merchant,
      r.suggestedCategoryId,
      r.categorySource,
    ]);
  const savedRules = (userId: string) =>
    getDb().select().from(merchantRules).where(eq(merchantRules.userId, userId));

  it("Personal imports follow rules, then corrected choices, and only then AI", async () => {
    const p = await personal();
    await p.spend("Harbour Air", p.food);
    await p.spend("Maple Market", p.travel);
    // Saved by an older import and since corrected: it must not win.
    await getDb()
      .insert(merchantRules)
      .values({ userId: p.userId, pattern: "HARBOUR AIR", categoryId: p.food, source: "ai" });
    await upsertManualRule(p.userId, "Maple Market", p.food);
    const file = csv("Harbour Air", "Maple Market", "New Place");
    expect((await review(p.userId, file))[0]).toEqual(["Harbour Air", p.food, "history"]);

    await getDb()
      .update(transactions)
      .set({ categoryId: p.travel })
      .where(and(eq(transactions.userId, p.userId), eq(transactions.merchant, "Harbour Air")));
    ai.mockClear();
    ai.mockResolvedValue(new Map([["New Place", "Food"]]));
    // The same file again: the preview cache must not repeat the old answer.
    expect(await review(p.userId, file)).toEqual([
      ["Harbour Air", p.travel, "history"],
      ["Maple Market", p.food, "rule"],
      ["New Place", p.food, "ai"],
    ]);
    expect(ai).toHaveBeenCalledTimes(1);
    expect(ai.mock.calls[0][0]).toEqual(["New Place"]);
    expect((await listRules(p.userId)).rules).toHaveLength(1);
  });

  it("Personal captures, backlog and imports add no rules and reuse AI's answer", async () => {
    const p = await personal();
    ai.mockResolvedValue(new Map([["Corner Cafe", "Food"]]));
    expect(await resolveMerchantCategory(p.userId, "Corner Cafe")).toBe(p.food);
    await p.spend("Corner Cafe", null);
    expect(await categorizeBacklog(p.userId)).toMatchObject({ resolved: 1, applied: 1 });
    await persistResolvedRows(p.userId, [
      {
        row: {
          occurredAt: "2026-10-06",
          merchant: "Lake Tours",
          amountCents: -900,
          sourceCategory: null,
          sourceTransactionType: null,
          sourceIncome: null,
          sourceAccount: null,
          note: null,
          kind: "expense",
          excludeFromBudget: false,
        },
        categoryId: p.travel,
        categorySource: null,
        incomeSourceId: null,
      },
    ]);
    expect(await savedRules(p.userId)).toEqual([]);
    ai.mockClear();
    expect(await resolveMerchantCategory(p.userId, "CORNER CAFE #2")).toBe(p.food);
    expect(await resolveMerchantCategory(p.userId, "Lake Tours")).toBe(p.travel);
    expect(ai).not.toHaveBeenCalled();
  });

  it("keeps using an answer an older version saved, without asking AI or listing it", async () => {
    const p = await personal();
    await getDb()
      .insert(merchantRules)
      .values({ userId: p.userId, pattern: "MAPLE GYM", categoryId: p.food, source: "ai" });
    expect(await resolveMerchantCategory(p.userId, "Maple Gym")).toBe(p.food);
    expect(await review(p.userId, csv("Maple Gym"))).toEqual([["Maple Gym", p.food, "history"]]);
    await p.spend("Maple Gym", null);
    expect(await categorizeBacklog(p.userId)).toMatchObject({ resolved: 1, applied: 1 });
    expect(ai).not.toHaveBeenCalled();
    const listed = await listRules(p.userId);
    expect(listed.rules).toEqual([]);
    expect(listed.earlier.map((r) => r.pattern)).toEqual(["MAPLE GYM"]);
  });

  it("keeps one Personal rule per merchant, however it is spelled", async () => {
    const p = await personal();
    const first = await upsertManualRule(p.userId, "Farm Boy", p.food);
    const second = await upsertManualRule(p.userId, "farmboy #3", p.travel);
    expect(second?.id).toBe(first?.id);
    const { rules } = await listRules(p.userId);
    expect(rules).toMatchObject([{ label: "farmboy #3", categoryId: p.travel }]);
    // A hidden automatic answer under the new spelling doesn't become a second rule.
    await getDb()
      .insert(merchantRules)
      .values({ userId: p.userId, pattern: "FARM BOY", categoryId: p.food, source: "ai" });
    await upsertManualRule(p.userId, "Farm Boy", p.food);
    expect(await listRules(p.userId)).toMatchObject({
      rules: [{ label: "Farm Boy", categoryId: p.food }],
      earlier: [],
    });
    // Two spellings saved before this existed: a new save settles both.
    await getDb()
      .insert(merchantRules)
      .values({ userId: p.userId, pattern: "FARMBOY", categoryId: p.travel, source: "manual" });
    await upsertManualRule(p.userId, "Farm Boy", p.food);
    expect((await listRules(p.userId)).rules.map((r) => r.categoryId)).toEqual([p.food, p.food]);
  });

  it("edits Personal rules without overwriting another and applies them on request", async () => {
    const p = await personal();
    const other = await personal();
    const rule = (await upsertManualRule(p.userId, "Maple Market", p.food))!;
    await upsertManualRule(p.userId, "Corner Cafe", p.food);
    const edit = (merchant: string, userId = p.userId) =>
      updateRule(userId, rule.id, { merchant, categoryId: p.travel });
    expect(await edit("corner cafe")).toEqual({ ok: false, reason: "taken" });
    expect(await edit("123")).toEqual({ ok: false, reason: "generic" });
    expect(await edit("Lake Tours", other.userId)).toEqual({ ok: false, reason: "missing" });
    // A leftover automatic row is invisible, so it must not block the name.
    await getDb()
      .insert(merchantRules)
      .values({ userId: p.userId, pattern: "LAKE TOURS", categoryId: p.food, source: "ai" });
    expect(await edit("Lake Tours")).toEqual({ ok: true, pattern: "LAKE TOURS" });
    await p.spend("Lake Tours", p.food);
    await p.spend("Lake Tours", p.travel);
    await p.spend("Lake Tours", p.food, { excludeFromBudget: true });
    expect(await applyRuleToExisting(p.userId, "LAKE TOURS", p.travel)).toBe(1);
    // Choosing "apply to this merchant" on a transaction replaces the rule.
    await applyCategoryToMerchant(p.userId, "Lake Tours", p.food);
    expect(
      (await listRules(p.userId)).rules.find((r) => r.pattern === "LAKE TOURS")?.categoryId,
    ).toBe(p.food);
  });

  it("groups learn from their own entries, ask AI only about the rest, and add no rules", async () => {
    const f = await fixture();
    const other = (await snapshot(f.a, f.g)).categories.find((c) => c.id !== f.category)!.id;
    await entry(f, { merchant: "Harbour Air", categoryId: other }, false);
    // A member's Personal choice must never reach the group.
    await getDb()
      .insert(transactions)
      .values({
        userId: f.a,
        merchant: "Private Shop",
        amountCents: -500,
        categoryId: null,
        occurredAt: new Date("2026-10-01T12:00:00Z"),
      });
    const file =
      "Date,Description,Amount,Source,Transaction Type,Category\n2026-10-05,Harbour Air,-10,Bank,Expense,\n2026-10-05,Private Shop,-10,Bank,Expense,";
    const preview = await previewGroupImport(
      f.b,
      f.g,
      parseGroupImportPreview({ csv: file, preset: "sprout", payerId: f.bm, aiCategorize: true }),
    );
    expect(preview.rows.map((r) => [r.merchant, r.suggestedCategoryId, r.categorySource])).toEqual([
      ["Harbour Air", other, "history"],
      ["Private Shop", null, null],
    ]);
    expect(ai.mock.calls[0][0]).toEqual(["Private Shop"]);
    const added = await entry(f, { merchant: "Harbour Air #7", categoryId: null }, false);
    let data = await snapshot(f.a, f.g);
    expect(data.entries.find((e) => e.id === added.id)?.categoryId).toBe(other);
    await importGroup(
      f.b,
      f.g,
      await reviewedImport(f.b, f.g, {
        csv: file,
        preset: "sprout",
        payerId: f.bm,
        settlement: true,
        aiCategorize: false,
        revision: data.group.revision,
        mutationId: crypto.randomUUID(),
      }),
    );
    data = await snapshot(f.a, f.g);
    expect(data.merchantRules).toEqual([]);
    // The member's Personal ledger learned nothing from the group either.
    expect(await resolveMerchantCategory(f.a, "Harbour Air")).toBeNull();
  });

  it("a group rule can recategorize existing expenses with their refunds", async () => {
    const f = await fixture();
    const other = (await snapshot(f.a, f.g)).categories.find((c) => c.id !== f.category)!.id;
    const expense = await entry(f, { merchant: "Maple Market" });
    const refund = await entry(
      f,
      { kind: "refund", merchant: "Maple Market", amountCents: 1000, refundOf: expense.id },
      false,
    );
    const rule = { type: "merchantRule", merchant: "Maple Market", categoryId: other } as const;
    await mutate(f.b, f.g, rule);
    const category = async (id: string) =>
      (await getDb().select().from(groupEntries).where(eq(groupEntries.id, id)))[0].categoryId;
    expect(await category(expense.id)).toBe(f.category);
    expect(await mutate(f.b, f.g, { ...rule, apply: true })).toMatchObject({ applied: 1 });
    expect(await category(expense.id)).toBe(other);
    expect(await category(refund.id)).toBe(other);
    const saved = (await snapshot(f.a, f.g)).entries.find((e) => e.id === expense.id)!;
    expect(saved.splitResult?.review).toBe("pending");
  });
});
