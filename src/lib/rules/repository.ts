import { and, eq, inArray, lt, ne } from "drizzle-orm";
import { getDb } from "@/db";
import { categories, merchantRules, transactions } from "@/db/schema";
import { normalizeMerchant } from "@/lib/import/normalize";
import { rowsToRecategorize } from "./match";

/** A rule as shown in Settings. `label` is null on some older rules, where the
 *  client falls back to the pattern; `categoryId` is null once its category was
 *  deleted. */
export interface RuleView {
  id: string;
  label: string | null;
  pattern: string;
  categoryId: string | null;
}

/** Category ids are user-owned; validate them before accepting a rule write. */
export async function categoryBelongsToUser(userId: string, categoryId: string): Promise<boolean> {
  const db = getDb();
  const [row] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(and(eq(categories.id, categoryId), eq(categories.userId, userId)))
    .limit(1);
  return Boolean(row);
}

/** A person's rules, alphabetically, apart from the answers older versions saved
 *  automatically (`ai`). Those can number in the hundreds, so Settings only shows
 *  one when it is searched for. */
export async function listRules(
  userId: string,
): Promise<{ rules: RuleView[]; earlier: RuleView[] }> {
  const rows = await getDb()
    .select({
      id: merchantRules.id,
      pattern: merchantRules.pattern,
      label: merchantRules.label,
      categoryId: merchantRules.categoryId,
      source: merchantRules.source,
    })
    .from(merchantRules)
    .where(eq(merchantRules.userId, userId));
  rows.sort((a, b) => (a.label ?? a.pattern).localeCompare(b.label ?? b.pattern));
  const view = (manual: boolean) =>
    rows
      .filter((row) => (row.source === "manual") === manual)
      .map(({ source: _source, ...rule }) => rule);
  return { rules: view(true), earlier: view(false) };
}

/** Create (or update) a user's manual rule for a merchant. Manual rules are
 *  authoritative — this upsert intentionally overwrites an existing rule for the
 *  same normalized merchant. Returns the rule's id + pattern, or null if the
 *  merchant normalizes to nothing (too generic to key on). */
export async function upsertManualRule(
  userId: string,
  merchant: string,
  categoryId: string,
): Promise<{ id: string; pattern: string } | null> {
  const pattern = normalizeMerchant(merchant);
  if (!pattern) return null;
  const db = getDb();
  const label = merchant.trim();
  const [row] = await db
    .insert(merchantRules)
    .values({ userId, pattern, label, categoryId, source: "manual" })
    .onConflictDoUpdate({
      target: [merchantRules.userId, merchantRules.pattern],
      set: { categoryId, label, source: "manual", updatedAt: new Date() },
    })
    .returning({ id: merchantRules.id, pattern: merchantRules.pattern });
  return row ?? null;
}

export type RuleUpdate =
  { ok: true; pattern: string } | { ok: false; reason: "missing" | "generic" | "taken" };

/** Change a rule's category and, when given, its merchant. Another rule for the
 *  same merchant is never overwritten by a rename. */
export async function updateRule(
  userId: string,
  id: string,
  { merchant, categoryId }: { merchant?: string; categoryId: string },
): Promise<RuleUpdate> {
  const pattern = merchant === undefined ? undefined : normalizeMerchant(merchant);
  if (pattern === "") return { ok: false, reason: "generic" };
  return getDb().transaction(async (tx) => {
    if (pattern) {
      const [taken] = await tx
        .select({ id: merchantRules.id, source: merchantRules.source })
        .from(merchantRules)
        .where(
          and(
            eq(merchantRules.userId, userId),
            eq(merchantRules.pattern, pattern),
            ne(merchantRules.id, id),
          ),
        );
      if (taken?.source === "manual") return { ok: false, reason: "taken" };
      // A hidden automatic row must not block a name the person can't see is used.
      if (taken) await tx.delete(merchantRules).where(eq(merchantRules.id, taken.id));
    }
    const [row] = await tx
      .update(merchantRules)
      .set({
        categoryId,
        source: "manual",
        updatedAt: new Date(),
        ...(pattern ? { pattern, label: merchant!.trim() } : {}),
      })
      .where(and(eq(merchantRules.id, id), eq(merchantRules.userId, userId)))
      .returning({ pattern: merchantRules.pattern });
    return row ? { ok: true, pattern: row.pattern } : { ok: false, reason: "missing" };
  });
}

/** Delete a rule. Existing transactions keep their category. */
export async function deleteRule(userId: string, id: string): Promise<boolean> {
  const db = getDb();
  const removed = await db
    .delete(merchantRules)
    .where(and(eq(merchantRules.id, id), eq(merchantRules.userId, userId)))
    .returning({ id: merchantRules.id });
  return removed.length > 0;
}

/** Apply a rule to existing transactions: set `categoryId` on every
 *  categorizable transaction (not income, not excluded) whose merchant
 *  normalizes to `pattern`. Returns how many rows changed. */
export async function applyRuleToExisting(
  userId: string,
  pattern: string,
  categoryId: string,
): Promise<number> {
  if (!pattern) return 0;
  const db = getDb();
  const rows = await db
    .select({
      id: transactions.id,
      merchant: transactions.merchant,
      categoryId: transactions.categoryId,
    })
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, userId),
        lt(transactions.amountCents, 0),
        eq(transactions.excludeFromBudget, false),
      ),
    );

  const ids = rowsToRecategorize(rows, pattern, categoryId).map((row) => row.id);
  if (ids.length === 0) return 0;

  await db
    .update(transactions)
    .set({ categoryId, updatedAt: new Date() })
    .where(and(eq(transactions.userId, userId), inArray(transactions.id, ids)));
  return ids.length;
}
