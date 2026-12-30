import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { categories, groupCategories, groupEntries, type groups } from "@/db/schema";
import { activity, type GroupTx, type MemberRow } from "@/lib/groups/context";
import { GroupError } from "@/lib/groups/validation";
import { occurredAtInputValue } from "@/lib/transactions/occurredAt";
import { keepPrivateDetails, takePurchases } from "./move";
import type { MovePurchasesOperation } from "./move-validation";
import { memberShareBasis, resolvePersonalCategory } from "./share";
import {
  categoryMaps,
  insertCopy,
  prefsFor,
  readShareState,
  rememberChoice,
  syncGroupPersonal,
} from "./sync";

/**
 * Move several of the author's Personal purchases into the group. Runs inside the
 * group write's transaction, so either all of them move or none do. The records
 * follow the group's split rules, with the author as payer.
 */
export async function movePurchases(
  tx: GroupTx,
  group: typeof groups.$inferSelect,
  actor: MemberRow,
  op: MovePurchasesOperation,
) {
  const userId = actor.userId;
  if (!userId) throw new GroupError("Please sign in again.", 401);
  const active = await tx
    .select({ id: groupCategories.id })
    .from(groupCategories)
    .where(and(eq(groupCategories.groupId, group.id), eq(groupCategories.archived, false)));
  const offered = new Set(active.map((category) => category.id));
  if (op.purchases.some((row) => !offered.has(row.categoryId)))
    throw new GroupError("Choose an active group category.");

  const taken = await takePurchases(
    tx,
    userId,
    op.purchases.map((row) => row.id),
  );
  const moved = taken.map((purchase, index) => ({
    purchase,
    entryId: randomUUID(),
    categoryId: op.purchases[index].categoryId,
  }));
  await tx.insert(groupEntries).values(
    moved.map(({ purchase, entryId, categoryId }) => ({
      id: entryId,
      groupId: group.id,
      authorId: actor.id,
      payerId: actor.id,
      categoryId,
      kind: "expense",
      amountCents: purchase.amountCents,
      merchant: purchase.merchant,
      // The private note stays out of what the group sees.
      note: "",
      occurredOn: occurredAtInputValue(purchase.occurredAt),
      settlement: true,
      splitMethod: "equal",
    })),
  );
  // One event, so members get one alert. It doesn't say where the records came from.
  await activity(tx, group.id, actor.id, "entriesAdded", null, {
    count: moved.length,
    entries: moved.map((row) => row.entryId),
  });
  await syncGroupPersonal(tx, group, actor, { newEntryIds: moved.map((row) => row.entryId) });

  if (!op.personalShare) return {};
  await rememberChoice(tx, actor.id, userId, op.personalShare.enabled);
  if (!op.personalShare.enabled) return {};
  const { entries, rules, groupCats } = await readShareState(tx, group);
  const maps = (await categoryMaps(tx, [userId])).get(userId) ?? {};
  const fallback = (await prefsFor(tx, [actor.id]))[actor.id]?.defaultCategoryId ?? null;
  const own = await tx
    .select({ id: categories.id, name: categories.name })
    .from(categories)
    .where(eq(categories.userId, userId));
  for (const { purchase, entryId, categoryId } of moved) {
    const entry = entries.find((row) => row.id === entryId);
    const basis = memberShareBasis(rules, entries, entryId, actor.id);
    if (!entry || !basis || basis.shareCents <= 0) continue;
    // Each share keeps its purchase's own category. Unlike the single form, nobody
    // picked that pairing here, so it isn't remembered for later records.
    const personalCategoryId =
      purchase.categoryId ??
      resolvePersonalCategory(
        groupCats.find((category) => category.id === categoryId),
        maps,
        fallback,
        own,
      );
    const copyId = await insertCopy(tx, userId, group, entry, basis, personalCategoryId, "mine");
    await keepPrivateDetails(tx, purchase, copyId);
  }
  return {};
}
