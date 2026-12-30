import { randomUUID } from "node:crypto";
import { and, eq, gt, isNotNull, sql } from "drizzle-orm";
import type { PgTable, PgColumn } from "drizzle-orm/pg-core";
import { getDb } from "@/db";
import {
  budgetChanges,
  categories,
  goals,
  groupCategoryPersonalMaps,
  groupMemberPersonalPrefs,
  incomeSources,
  merchantRules,
  recurringItems,
  transactions,
  users,
} from "@/db/schema";
import { lockUser } from "@/lib/groups/context";
import { isUntouchedStarter, type CategorySet } from "./category-set";
import { buildDefaultCategories } from "./default-tree";

type Db = ReturnType<typeof getDb>;
type Reader = Db | Parameters<Parameters<Db["transaction"]>[0]>[0];

/** Whether to ask this person how detailed their categories should be: they never answered,
 *  and the ledger holds nothing of theirs that replacing its categories could disturb. */
export async function needsCategorySet(db: Reader, userId: string): Promise<boolean> {
  const owned = (table: PgTable & { userId: PgColumn }) =>
    sql`exists (select 1 from ${table} where ${eq(table.userId, userId)})`;
  const [account] = await db
    .select({
      used: sql<boolean>`${sql.join(
        [
          owned(transactions),
          owned(recurringItems),
          owned(merchantRules),
          owned(goals),
          owned(budgetChanges),
          owned(groupCategoryPersonalMaps),
          sql`exists (select 1 from ${incomeSources} where ${and(eq(incomeSources.userId, userId), gt(incomeSources.expectedMonthlyCents, 0))})`,
          sql`exists (select 1 from ${groupMemberPersonalPrefs} where ${and(eq(groupMemberPersonalPrefs.userId, userId), isNotNull(groupMemberPersonalPrefs.defaultCategoryId))})`,
        ],
        sql` or `,
      )}`,
      answer: users.categorySet,
      budgetPoolCents: users.budgetPoolCents,
    })
    .from(users)
    .where(eq(users.id, userId));
  if (!account || account.answer || account.budgetPoolCents || account.used) return false;
  return isUntouchedStarter(
    await db.select().from(categories).where(eq(categories.userId, userId)),
  );
}

/** Save the answer and give the ledger that starter list. Checked again under the account lock:
 *  an answer from a second tab, or after a first record arrived, changes nothing. */
export async function chooseCategorySet(userId: string, set: CategorySet) {
  return getDb().transaction(async (tx) => {
    await lockUser(tx, userId);
    if (!(await needsCategorySet(tx, userId))) return { ok: true };
    await tx.delete(categories).where(eq(categories.userId, userId));
    await tx
      .insert(categories)
      .values(buildDefaultCategories(randomUUID, set).map((row) => ({ ...row, userId })));
    await tx.update(users).set({ categorySet: set }).where(eq(users.id, userId));
    return { ok: true };
  });
}
