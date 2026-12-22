import { categoryLabel } from "@/lib/categories/labels";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { categories } from "@/db/schema";
import { categorizeMerchants } from "@/lib/import/ai-categorize";
import { normalizeMerchant } from "@/lib/import/normalize";
import { merchantCategorizer } from "@/lib/rules/history";
import { loadPersonalKnowledge } from "@/lib/rules/personal";

/** Resolve a single merchant → categoryId, in import's order: a rule
 *  the person made, then what they usually choose, then the Haiku categorizer
 *  (`categorizeMerchants`). The answer lands on the captured transaction, which
 *  is what the next lookup learns from.
 *
 *  Import categorizes a whole batch in one AI call; ingest resolves one merchant
 *  at a time (low volume), so this is the per-merchant sibling of that path — the
 *  shared primitive is `categorizeMerchants`. Best-effort: any AI failure (or no
 *  key) resolves to null and the row stays uncategorized, exactly like import. */
export async function resolveMerchantCategory(
  userId: string,
  merchant: string,
): Promise<string | null> {
  if (!normalizeMerchant(merchant)) return null;

  const { rules, records, earlier } = await loadPersonalKnowledge(userId);
  const known = merchantCategorizer(rules, records, earlier)(merchant);
  if (known) return known.categoryId;

  // Haiku, mapped to one of the user's own categories.
  const db = getDb();
  const cats = await db
    .select({ id: categories.id, name: categories.name, parentId: categories.parentId })
    .from(categories)
    .where(eq(categories.userId, userId));
  if (cats.length === 0) return null;

  const idByName = new Map(cats.map((c) => [categoryLabel(cats, c), c.id]));
  const nameByDisplay = await categorizeMerchants([merchant], [...idByName.keys()]);
  const categoryName = nameByDisplay.get(merchant);
  return (categoryName && idByName.get(categoryName)) || null;
}
