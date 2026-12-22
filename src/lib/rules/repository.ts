import { and, eq, inArray, lt } from "drizzle-orm";
import { getDb } from "@/db";
import { categories, merchantRules, transactions } from "@/db/schema";
import { normalizeMerchant } from "@/lib/import/normalize";
import { ruleMatches, rowsToRecategorize, rulesForMerchant } from "./match";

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
 *  same merchant, however either is spelled. Returns the rule's id + pattern, or null if the
 *  merchant normalizes to nothing (too generic to key on). */
export async function upsertManualRule(
  userId: string,
  merchant: string,
  categoryId: string,
): Promise<{ id: string; pattern: string } | null> {
  const pattern = normalizeMerchant(merchant);
  if (!pattern) return null;
  const label = merchant.trim();
  return getDb().transaction(async (tx) => {
    const same = rulesForMerchant(await savedRules(tx, userId), merchant);
    const manual = same.filter((rule) => rule.source === "manual");
    // A person's own rule before a hidden automatic one, or both would be listed.
    const current = manual[0] ?? same[0];
    const hidden = same.find((rule) => rule.pattern === pattern && rule.id !== current.id);
    if (hidden && hidden.source !== "manual")
      await tx.delete(merchantRules).where(eq(merchantRules.id, hidden.id));
    // Rules that spell this merchant another way follow along, so no two disagree.
    const others = manual.filter((rule) => rule.id !== current?.id).map((rule) => rule.id);
    if (others.length)
      await tx
        .update(merchantRules)
        .set({ categoryId, updatedAt: new Date() })
        .where(inArray(merchantRules.id, others));
    const saved = { pattern, label, categoryId, source: "manual", updatedAt: new Date() };
    const [row] = current
      ? await tx
          .update(merchantRules)
          .set(saved)
          .where(eq(merchantRules.id, current.id))
          .returning({ id: merchantRules.id, pattern: merchantRules.pattern })
      : await tx
          .insert(merchantRules)
          .values({ userId, ...saved })
          .onConflictDoUpdate({
            target: [merchantRules.userId, merchantRules.pattern],
            set: saved,
          })
          .returning({ id: merchantRules.id, pattern: merchantRules.pattern });
    return row ?? null;
  });
}

type Tx = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

const savedRules = (tx: Tx, userId: string) =>
  tx
    .select({
      id: merchantRules.id,
      pattern: merchantRules.pattern,
      source: merchantRules.source,
    })
    .from(merchantRules)
    .where(eq(merchantRules.userId, userId))
    .orderBy(merchantRules.pattern);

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
      const saved = await savedRules(tx, userId);
      const own = saved.find((rule) => rule.id === id);
      const others = rulesForMerchant(saved, merchant!).filter((rule) => rule.id !== id);
      // Two older rules may already spell one merchant differently. Each stays
      // editable, as long as it isn't renamed onto the other.
      const moved = !own || !ruleMatches(own.pattern, pattern);
      if (others.some((rule) => rule.source === "manual" && (moved || rule.pattern === pattern)))
        return { ok: false, reason: "taken" };
      // A hidden automatic row must not block a name the person can't see is used.
      const hidden = others.find((rule) => rule.pattern === pattern);
      if (hidden) await tx.delete(merchantRules).where(eq(merchantRules.id, hidden.id));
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
 *  matches `pattern`. Returns how many rows changed. */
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
