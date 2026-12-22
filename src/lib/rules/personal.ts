import { and, eq, isNotNull, isNull, lt, ne, or } from "drizzle-orm";
import { getDb } from "../../db";
import { merchantRules, transactions } from "../../db/schema";
import {
  personalHistory,
  type EarlierAnswer,
  type HistoryRecord,
  type MerchantRule,
} from "./history";

/** What Personal knows about merchants: the rules this person made, their own
 *  categorized expenses, and the answers older versions saved automatically
 *  (`ai`), which only count where the first two say nothing. */
export async function loadPersonalKnowledge(userId: string): Promise<{
  rules: MerchantRule[];
  records: HistoryRecord[];
  earlier: EarlierAnswer[];
}> {
  const db = getDb();
  const [saved, rows] = await Promise.all([
    db
      .select({
        pattern: merchantRules.pattern,
        categoryId: merchantRules.categoryId,
        source: merchantRules.source,
      })
      .from(merchantRules)
      .where(eq(merchantRules.userId, userId))
      .orderBy(merchantRules.pattern),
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
    rules: saved.filter((rule) => rule.source === "manual"),
    earlier: saved.filter((rule) => rule.source !== "manual"),
    records: personalHistory(
      rows.map((row) => ({
        ...row,
        occurredAt: new Date(row.occurredAt).toISOString(),
        createdAt: row.createdAt.toISOString(),
      })),
    ),
  };
}
