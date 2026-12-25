import { categoryLabel } from "@/lib/categories/labels";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { categories } from "@/db/schema";
import { aiMerchantCategories } from "@/lib/import/ai-merchants";
import { merchantKey } from "@/lib/import/normalize";
import { merchantCategorizer } from "@/lib/rules/history";
import { loadPersonalKnowledge } from "@/lib/rules/personal";

/** Resolve a single merchant → categoryId for a capture channel. */
export async function resolveMerchantCategory(
  userId: string,
  merchant: string,
): Promise<string | null> {
  const answers = await resolveMerchantCategories(userId, [merchant]);
  return answers.get(merchantKey(merchant)) ?? null;
}

/** Resolve merchants → categoryId, keyed by `merchantKey`, in import's order: a
 *  rule the person made, then what they usually choose, then AI. The answer lands
 *  on the saved transaction, which is what the next lookup learns from.
 *  Best-effort: any AI failure (or no key) leaves the merchant out and its rows
 *  stay uncategorized, exactly like import. `aiTimeoutMs` gives up on AI for
 *  callers that must finish within a fixed time. */
export async function resolveMerchantCategories(
  userId: string,
  merchants: string[],
  { aiTimeoutMs }: { aiTimeoutMs?: number } = {},
): Promise<Map<string, string>> {
  const answers = new Map<string, string>();
  const named = merchants.filter((merchant) => merchantKey(merchant));
  if (named.length === 0) return answers;

  const { rules, records, earlier } = await loadPersonalKnowledge(userId);
  const lookup = merchantCategorizer(rules, records, earlier);
  const unknown: string[] = [];
  for (const merchant of named) {
    const known = lookup(merchant);
    if (known) answers.set(merchantKey(merchant), known.categoryId);
    else unknown.push(merchant);
  }
  if (unknown.length === 0) return answers;

  const cats = await getDb()
    .select({ id: categories.id, name: categories.name, parentId: categories.parentId })
    .from(categories)
    .where(eq(categories.userId, userId));
  if (cats.length === 0) return answers;

  const asking = aiMerchantCategories(
    unknown,
    new Map(cats.map((c) => [categoryLabel(cats, c), c.id])),
  );
  const suggested = await (aiTimeoutMs ? within(asking, aiTimeoutMs) : asking);
  for (const [key, categoryId] of suggested ?? []) answers.set(key, categoryId);
  return answers;
}

/** The result, or null when it takes too long. */
async function within<T>(work: Promise<T>, ms: number): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), ms);
  });
  try {
    return await Promise.race([work, timeout]);
  } finally {
    clearTimeout(timer);
  }
}
