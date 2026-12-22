import { and, asc, count, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { businesses, transactions } from "@/db/schema";
import type { Business } from "@/lib/types";
import type { BusinessInput } from "./validation";

const toBusiness = (row: typeof businesses.$inferSelect): Business => ({
  id: row.id,
  name: row.name,
  emoji: row.emoji,
  color: row.color,
  sortOrder: row.sortOrder,
});

export async function listBusinesses(userId: string): Promise<Business[]> {
  const rows = await getDb()
    .select({ business: businesses, transactionCount: count(transactions.id) })
    .from(businesses)
    .leftJoin(
      transactions,
      and(eq(transactions.businessId, businesses.id), eq(transactions.userId, userId)),
    )
    .where(eq(businesses.userId, userId))
    .groupBy(businesses.id)
    // Every business is created with the same sort order, so age keeps rows in
    // place when one is edited.
    .orderBy(asc(businesses.sortOrder), asc(businesses.createdAt), asc(businesses.id));
  return rows.map(({ business, transactionCount }) => ({
    ...toBusiness(business),
    transactionCount,
  }));
}

export async function createBusiness(userId: string, input: BusinessInput): Promise<Business> {
  const [row] = await getDb()
    .insert(businesses)
    .values({ userId, ...input, sortOrder: 0 })
    .returning();
  return toBusiness(row);
}

export async function updateBusiness(
  userId: string,
  id: string,
  input: BusinessInput,
): Promise<Business | null> {
  const [row] = await getDb()
    .update(businesses)
    .set({ ...input, updatedAt: new Date() })
    .where(and(eq(businesses.id, id), eq(businesses.userId, userId)))
    .returning();
  return row ? toBusiness(row) : null;
}

/** Referential ownership check prevents assigning another user's business UUID. */
export async function userOwnsBusiness(userId: string, id: string): Promise<boolean> {
  return (
    (
      await getDb()
        .select({ id: businesses.id })
        .from(businesses)
        .where(and(eq(businesses.id, id), eq(businesses.userId, userId)))
        .limit(1)
    ).length === 1
  );
}

/** Deletion relies on FK SET NULL: transactions remain, only their assignment clears. */
export async function deleteBusiness(userId: string, id: string): Promise<boolean> {
  return (
    (
      await getDb()
        .delete(businesses)
        .where(and(eq(businesses.id, id), eq(businesses.userId, userId)))
        .returning({ id: businesses.id })
    ).length > 0
  );
}
