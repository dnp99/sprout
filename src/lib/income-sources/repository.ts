import { and, asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { incomeSources } from "@/db/schema";
import { saveAmount } from "@/lib/budget-plan/changes-repository";
import { lockUser } from "@/lib/groups/context";
import type { IncomeSource } from "@/lib/types";

const toIncomeSource = (row: typeof incomeSources.$inferSelect): IncomeSource => ({
  id: row.id,
  name: row.name,
  emoji: row.emoji,
  expectedMonthlyCents: row.expectedMonthlyCents,
  sortOrder: row.sortOrder,
});

const DEFAULT_INCOME_SOURCE = { name: "Main paycheck", emoji: "💼" };

export async function listIncomeSources(userId: string): Promise<IncomeSource[]> {
  return (
    await getDb()
      .select()
      .from(incomeSources)
      .where(eq(incomeSources.userId, userId))
      .orderBy(asc(incomeSources.sortOrder))
  ).map(toIncomeSource);
}

/** Existing accounts predate income sources. Provision a useful starting label
 * lazily when their summary is first loaded, rather than guessing a source for
 * every historical positive transaction. */
export async function listOrCreateDefaultIncomeSources(userId: string): Promise<IncomeSource[]> {
  const existing = await listIncomeSources(userId);
  if (existing.length > 0) return existing;

  const [row] = await getDb()
    .insert(incomeSources)
    .values({ userId, ...DEFAULT_INCOME_SOURCE })
    .returning();
  return [toIncomeSource(row)];
}

interface IncomeSourceInput {
  name: string;
  emoji: string;
  expectedMonthlyCents: number;
}

/** Expected income counts from `month` onward, like every other budget amount. */
export async function createIncomeSource(
  userId: string,
  input: IncomeSourceInput,
  month: string,
): Promise<IncomeSource> {
  return getDb().transaction(async (tx) => {
    await lockUser(tx, userId);
    const [row] = await tx
      .insert(incomeSources)
      .values({ userId, ...input })
      .returning();
    await saveAmount(tx, userId, { incomeSourceId: row.id }, month, input.expectedMonthlyCents, 0);
    return toIncomeSource(row);
  });
}

export async function updateIncomeSource(
  userId: string,
  id: string,
  { name, emoji, expectedMonthlyCents: cents }: IncomeSourceInput,
  month: string,
): Promise<IncomeSource | null> {
  return getDb().transaction(async (tx) => {
    await lockUser(tx, userId);
    const own = and(eq(incomeSources.id, id), eq(incomeSources.userId, userId));
    const [before] = await tx.select().from(incomeSources).where(own);
    if (!before) return null;
    const expectedMonthlyCents = await saveAmount(
      tx,
      userId,
      { incomeSourceId: id },
      month,
      cents,
      before.expectedMonthlyCents,
    );
    const [row] = await tx
      .update(incomeSources)
      .set({ name, emoji, expectedMonthlyCents, updatedAt: new Date() })
      .where(own)
      .returning();
    return toIncomeSource(row);
  });
}

/** Check ownership before a transaction references a source. This prevents a
 *  guessed UUID from linking one user's income to another user's source. */
export async function userOwnsIncomeSource(userId: string, id: string): Promise<boolean> {
  const rows = await getDb()
    .select({ id: incomeSources.id })
    .from(incomeSources)
    .where(and(eq(incomeSources.id, id), eq(incomeSources.userId, userId)))
    .limit(1);
  return rows.length === 1;
}

export async function deleteIncomeSource(userId: string, id: string): Promise<boolean> {
  const rows = await getDb()
    .delete(incomeSources)
    .where(and(eq(incomeSources.id, id), eq(incomeSources.userId, userId)))
    .returning({ id: incomeSources.id });
  return rows.length > 0;
}
