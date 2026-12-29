import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeDb, getDb } from "@/db";
import { categories, incomeSources, users } from "@/db/schema";
import { createCategory, updateCategory } from "@/lib/categories/repository";
import { organizeCategories } from "@/lib/categories/organize-repository";
import { categoryRevision } from "@/lib/categories/tree-policy";
import type { CategoryTreeDraft } from "@/lib/groups/category-tree";
import { updateIncomeSource } from "@/lib/income-sources/repository";
import { updateUser } from "@/lib/user/repository";
import { listBudgetChanges } from "./changes-repository";
import { amountIn, BUDGET_START, LIMIT } from "./history";
import { saveBudgetPlan } from "./repository";

const url = process.env.GROUP_TEST_DATABASE_URL;

async function account() {
  const db = getDb();
  const [user] = await db
    .insert(users)
    .values({ name: "Alex", email: `${randomUUID()}@example.test`, budgetPoolCents: 100 })
    .returning();
  const [category] = await db
    .insert(categories)
    .values({ userId: user.id, name: "Groceries", emoji: "🛒", color: "#c98a5a" })
    .returning();
  const [source] = await db
    .insert(incomeSources)
    .values({ userId: user.id, name: "Paycheque" })
    .returning();
  return { user: user.id, category: category.id, source: source.id };
}
const pool = async (id: string) =>
  (await getDb().select().from(users).where(eq(users.id, id)))[0].budgetPoolCents;

describe.skipIf(!url)("saving a budget plan in isolated PostgreSQL", () => {
  beforeAll(async () => {
    if (!url || !/^\/sprout_groups_test_\d+$/.test(new URL(url).pathname))
      throw Error("Refusing non-test database");
    await closeDb();
    process.env.DATABASE_URL = url;
  });
  afterAll(closeDb);

  it("saves every part of the plan and leaves names alone", async () => {
    const a = await account();
    const saved = await saveBudgetPlan(
      a.user,
      {
        budgetPoolCents: 500_00,
        allocations: { [a.category]: 200_00 },
        expectedIncome: { [a.source]: 900_00 },
        newIncomeSources: [{ name: "Tutoring", emoji: "💼", expectedMonthlyCents: 50_00 }],
      },
      "2026-12",
    );
    expect(saved).toBe(true);
    expect(await pool(a.user)).toBe(500_00);
    const [category] = await getDb().select().from(categories).where(eq(categories.id, a.category));
    expect(category).toMatchObject({ name: "Groceries", monthlyBudgetCents: 200_00 });
    const sources = await getDb()
      .select()
      .from(incomeSources)
      .where(eq(incomeSources.userId, a.user));
    expect(sources.map((s) => [s.name, s.expectedMonthlyCents]).sort()).toEqual([
      ["Paycheque", 900_00],
      ["Tutoring", 50_00],
    ]);
  });

  it("writes nothing when an id belongs to another account", async () => {
    const a = await account();
    const b = await account();
    for (const foreign of [
      { allocations: { [b.category]: 1 }, expectedIncome: {} },
      { allocations: {}, expectedIncome: { [b.source]: 1 } },
    ])
      expect(
        await saveBudgetPlan(
          a.user,
          { budgetPoolCents: 999, newIncomeSources: [], ...foreign },
          "2026-12",
        ),
      ).toBe(false);
    expect(await pool(a.user)).toBe(100);
    const [category] = await getDb().select().from(categories).where(eq(categories.id, b.category));
    expect(category.monthlyBudgetCents).toBe(0);
    expect(await listBudgetChanges(a.user)).toEqual([]);
  });

  it("keeps earlier months, follows on into later ones, and stores the latest amount", async () => {
    const a = await account();
    const save = (month: string, cents: number) =>
      saveBudgetPlan(
        a.user,
        {
          budgetPoolCents: cents,
          allocations: { [a.category]: cents },
          expectedIncome: { [a.source]: cents },
          newIncomeSources: [],
        },
        month,
      );
    await save("2026-12", 500);
    await save("2026-10", 300);
    const changes = await listBudgetChanges(a.user);
    for (const [subject, before] of [
      [LIMIT, 100],
      [a.category, 0],
      [a.source, 0],
    ] as const) {
      const rows = changes.filter((change) => change.subject === subject);
      expect(["2026-09", "2026-10", "2026-11", "2026-12"].map((m) => amountIn(rows, m, 0))).toEqual(
        [before, 300, 300, 500],
      );
    }
    expect(await pool(a.user)).toBe(500);
    // Saving the same month again replaces it.
    await save("2026-12", 700);
    expect(await pool(a.user)).toBe(700);
    expect(await listBudgetChanges(a.user)).toHaveLength(9);
  });

  it("applies category and income forms from their month, and renames without a change", async () => {
    const a = await account();
    const form = { name: "Food", emoji: "🛒", color: "#c98a5a", budgetGroup: null };
    const made = await createCategory(a.user, { ...form, monthlyBudgetCents: 400 }, "2026-11");
    await updateCategory(
      a.user,
      made.id,
      { ...form, name: "Meals", monthlyBudgetCents: 400 },
      "2026-12",
    );
    await updateCategory(a.user, made.id, { ...form, monthlyBudgetCents: 250 }, "2026-10");
    await updateIncomeSource(
      a.user,
      a.source,
      { name: "Pay", emoji: "💼", expectedMonthlyCents: 90 },
      "2026-12",
    );
    const changes = await listBudgetChanges(a.user);
    expect(
      changes.filter((c) => c.subject === made.id).map((c) => [c.month, c.amountCents]),
    ).toEqual([
      [BUDGET_START, 0],
      ["2026-10", 250],
      ["2026-11", 400],
    ]);
    expect(changes.filter((c) => c.subject === a.source)).toHaveLength(2);
    // An older installed app that sets the limit through the profile keeps past months too.
    expect((await updateUser(a.user, { budgetPoolCents: 800 }))?.budgetPoolCents).toBe(800);
    expect((await listBudgetChanges(a.user)).filter((c) => c.subject === LIMIT)).toHaveLength(2);
  });

  it("adds both histories when categories merge", async () => {
    const a = await account();
    const form = { name: "Snacks", emoji: "🍿", color: "#c98a5a", budgetGroup: null };
    const snacks = await createCategory(a.user, { ...form, monthlyBudgetCents: 50 }, "2026-11");
    await saveBudgetPlan(
      a.user,
      { allocations: { [a.category]: 200 }, expectedIncome: {}, newIncomeSources: [] },
      "2026-12",
    );
    const owned = await getDb().select().from(categories).where(eq(categories.userId, a.user));
    const { id, name, emoji, color, parentId } = owned.find((c) => c.id === a.category)!;
    await organizeCategories(
      a.user,
      {
        nodes: [{ id, name, emoji, color, parentId }],
        merges: [{ sourceId: snacks.id, targetId: id }],
      } as CategoryTreeDraft,
      categoryRevision(owned),
    );
    const changes = await listBudgetChanges(a.user);
    expect(changes.map((c) => [c.subject, c.month, c.amountCents])).toEqual([
      [id, BUDGET_START, 0],
      [id, "2026-11", 50],
      [id, "2026-12", 250],
    ]);
    const [left] = await getDb().select().from(categories).where(eq(categories.id, id));
    expect(left.monthlyBudgetCents).toBe(250);
  });
});
