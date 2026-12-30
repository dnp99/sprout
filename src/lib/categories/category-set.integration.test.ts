import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { getDb } from "@/db";
import { categories, goals, groupCategories, transactions, users } from "@/db/schema";
import { createGroup } from "@/lib/groups/repository";
import { buildDefaultCategories } from "./default-tree";
import { chooseCategorySet, needsCategorySet } from "./setup-repository";

async function account() {
  const [user] = await getDb()
    .insert(users)
    .values({ name: "Alex", email: `${randomUUID()}@example.test` })
    .returning();
  await getDb()
    .insert(categories)
    .values(buildDefaultCategories(randomUUID).map((row) => ({ ...row, userId: user.id })));
  return user.id;
}
const owned = (userId: string) =>
  getDb().select().from(categories).where(eq(categories.userId, userId));
const asks = (userId: string) => needsCategorySet(getDb(), userId);

describe.skipIf(!process.env.GROUP_TEST_DATABASE_URL)("first-run category choice", () => {
  it("gives an unused account the chosen list once", async () => {
    const alex = await account();
    const taylor = await account();
    expect(await asks(alex)).toBe(true);
    await chooseCategorySet(alex, "simple");
    expect(await owned(alex)).toHaveLength(10);
    expect(await asks(alex)).toBe(false);
    // A second tab answering late must not replace the first answer.
    await chooseCategorySet(alex, "detailed");
    expect(await owned(alex)).toHaveLength(10);
    // Nobody else's categories move.
    expect(await owned(taylor)).toHaveLength(80);
    expect(await asks(taylor)).toBe(true);
    await chooseCategorySet(taylor, "detailed");
    expect(await owned(taylor)).toHaveLength(80);
    expect(await asks(taylor)).toBe(false);
  });

  it("never replaces the categories of an account in use", async () => {
    const withRecord = await account();
    const [category] = await owned(withRecord);
    await getDb().insert(transactions).values({
      userId: withRecord,
      categoryId: category.id,
      merchant: "Maple Market",
      amountCents: -1200,
      occurredAt: new Date(),
    });
    const withGoal = await account();
    await getDb()
      .insert(goals)
      .values({ userId: withGoal, name: "Trip", emoji: "✈️", color: "#d97a54", targetCents: 1000 });
    const withBudget = await account();
    await getDb().update(users).set({ budgetPoolCents: 100 }).where(eq(users.id, withBudget));
    const withEdit = await account();
    const [edited] = await owned(withEdit);
    await getDb()
      .update(categories)
      .set({ name: "Home", updatedAt: new Date(Date.now() + 1000) })
      .where(eq(categories.id, edited.id));
    for (const id of [withRecord, withGoal, withBudget, withEdit]) {
      expect(await asks(id)).toBe(false);
      await chooseCategorySet(id, "simple");
      expect(await owned(id)).toHaveLength(80);
    }
    const [record] = await getDb()
      .select()
      .from(transactions)
      .where(eq(transactions.userId, withRecord));
    expect(record.categoryId).toBe(category.id);
  });

  it("starts a group with the list its creator picked, and all of it when none was sent", async () => {
    const alex = await account();
    const size = async (groupId: string) =>
      (await getDb().select().from(groupCategories).where(eq(groupCategories.groupId, groupId)))
        .length;
    const key = randomUUID();
    const simple = await createGroup(alex, "Maple House", key, "simple");
    expect(await size(simple.id)).toBe(10);
    expect(await createGroup(alex, "Maple House", key, "simple")).toEqual(simple);
    await expect(createGroup(alex, "Maple House", key, "detailed")).rejects.toThrow(/already used/);
    expect(await size((await createGroup(alex, "Cabin", randomUUID(), "detailed")).id)).toBe(80);
    expect(await size((await createGroup(alex, "Older page")).id)).toBe(80);
  });
});
