import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { categories } from "@/db/schema";
import { saveAmount } from "@/lib/budget-plan/changes-repository";
import { lockUser } from "@/lib/groups/context";
import { toCategory } from "@/lib/transactions/dto";
import type { Category } from "@/lib/types";
import type { CategoryInput } from "./validation";
import { GroupError } from "@/lib/groups/validation";
import { validateGroupCategoryNames } from "@/lib/groups/category-tree";

/** Serialize category definitions with organizer saves, including empty-tree inserts. The
 * budget counts from `month` onward. */
export async function createCategory(
  userId: string,
  input: CategoryInput,
  month: string,
): Promise<Category> {
  return getDb().transaction(async (tx) => {
    await lockUser(tx, userId);
    if (input.parentId) await requireParent(tx, userId, input.parentId, input.name);
    const [last] = await tx
      .select({ order: sql<number>`coalesce(max(${categories.sortOrder}), -1)` })
      .from(categories)
      .where(eq(categories.userId, userId));
    const [row] = await tx
      .insert(categories)
      .values({ userId, ...input, sortOrder: Number(last.order) + 1 })
      .returning();
    await saveAmount(tx, userId, { categoryId: row.id }, month, input.monthlyBudgetCents, 0);
    return toCategory(row, 0);
  });
}
/** Categories nest one level, and siblings need different names to stay tellable apart. */
async function requireParent(
  tx: Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0],
  userId: string,
  parentId: string,
  name: string,
) {
  const owned = await tx.select().from(categories).where(eq(categories.userId, userId));
  const parent = owned.find((category) => category.id === parentId);
  if (!parent || parent.parentId) throw new GroupError("Choose a different top-level parent.");
  const same = name.trim().toLowerCase();
  if (owned.some((c) => c.parentId === parentId && c.name.trim().toLowerCase() === same))
    throw new GroupError(`${parent.name} already has a subcategory with this name.`);
}
/** Identity changes never move or delete the category's transactions. The budget is the one
 * for `month` and counts from then on. */
export async function updateCategory(
  userId: string,
  id: string,
  { name, emoji, color, monthlyBudgetCents: cents, budgetGroup }: CategoryInput,
  month: string,
): Promise<Category | null> {
  return getDb().transaction(async (tx) => {
    await lockUser(tx, userId);
    const own = and(eq(categories.id, id), eq(categories.userId, userId));
    const [before] = await tx.select().from(categories).where(own);
    if (!before) return null;
    const monthlyBudgetCents = await saveAmount(
      tx,
      userId,
      { categoryId: id },
      month,
      cents,
      before.monthlyBudgetCents,
    );
    const [row] = await tx
      .update(categories)
      .set({ name, emoji, color, monthlyBudgetCents, budgetGroup, updatedAt: new Date() })
      .where(own)
      .returning();
    return toCategory(row, 0);
  });
}
/** Promote children and preserve bills as uncategorized, atomically. */
export async function deleteCategory(userId: string, id: string): Promise<boolean> {
  return getDb().transaction(async (tx) => {
    await lockUser(tx, userId);
    const [owned] = await tx
      .select({ id: categories.id })
      .from(categories)
      .where(and(eq(categories.id, id), eq(categories.userId, userId)));
    if (!owned) return false;
    const definitions = await tx.select().from(categories).where(eq(categories.userId, userId));
    // Keep promoted children unambiguous before touching any persisted assignment.
    validateGroupCategoryNames(
      definitions
        .filter((node) => node.id !== id)
        .map((node) => ({
          ...node,
          archived: false,
          parentId: node.parentId === id ? null : node.parentId,
        })),
    );
    await tx
      .update(categories)
      .set({ parentId: null })
      .where(and(eq(categories.userId, userId), eq(categories.parentId, id)));
    const rows = await tx
      .delete(categories)
      .where(and(eq(categories.id, id), eq(categories.userId, userId)))
      .returning({ id: categories.id });
    return rows.length > 0;
  });
}

/** Required manual categories must belong to the authenticated ledger owner. */
export async function userOwnsCategory(userId: string, id: string): Promise<boolean> {
  const [row] = await getDb()
    .select({ id: categories.id })
    .from(categories)
    .where(and(eq(categories.userId, userId), eq(categories.id, id)))
    .limit(1);
  return Boolean(row);
}
