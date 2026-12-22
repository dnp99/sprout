import { and, eq, isNotNull, isNull, lt, ne, or } from "drizzle-orm";
import { getDb } from "../../db";
import { merchantRules, transactions } from "../../db/schema";
import { personalHistory, type HistoryRecord, type MerchantRule } from "./history";

/** What Personal knows about merchants: the rules this person made and their own
 *  categorized expenses. Rules saved automatically by older versions (`ai`) are
 *  ignored, because they keep an answer the person may since have corrected. */
export async function loadPersonalKnowledge(
  userId: string,
): Promise<{ rules: MerchantRule[]; records: HistoryRecord[] }> {
  const db = getDb();
  const [rules, rows] = await Promise.all([
    db
      .select({ pattern: merchantRules.pattern, categoryId: merchantRules.categoryId })
      .from(merchantRules)
      .where(and(eq(merchantRules.userId, userId), eq(merchantRules.source, "manual"))),
    db
      .select({
        merchant: transactions.merchant,
        categoryId: transactions.categoryId,
        amountCents: transactions.amountCents,
        occurredAt: transactions.occurredAt,
        createdAt: transactions.createdAt,
      })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          lt(transactions.amountCents, 0),
          isNotNull(transactions.categoryId),
          eq(transactions.excludeFromBudget, false),
          // Typed entries have no source, and NULL <> 'group' is not true in SQL.
          or(isNull(transactions.source), ne(transactions.source, "group")),
        ),
      ),
  ]);
  return {
    rules,
    records: personalHistory(
      rows.map((row) => ({
        ...row,
        occurredAt: new Date(row.occurredAt).toISOString(),
        createdAt: row.createdAt.toISOString(),
      })),
    ),
  };
}
