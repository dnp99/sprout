import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeDb, getDb } from "@/db";
import { categories, incomeSources, users } from "@/db/schema";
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
    const saved = await saveBudgetPlan(a.user, {
      budgetPoolCents: 500_00,
      allocations: { [a.category]: 200_00 },
      expectedIncome: { [a.source]: 900_00 },
      newIncomeSources: [{ name: "Tutoring", emoji: "💼", expectedMonthlyCents: 50_00 }],
    });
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
        await saveBudgetPlan(a.user, { budgetPoolCents: 999, newIncomeSources: [], ...foreign }),
      ).toBe(false);
    expect(await pool(a.user)).toBe(100);
    const [category] = await getDb().select().from(categories).where(eq(categories.id, b.category));
    expect(category.monthlyBudgetCents).toBe(0);
  });
});
