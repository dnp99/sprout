import { eq, inArray, isNotNull } from "drizzle-orm";
import { getDb } from "@/db";
import { groups, transactionGroupLinks } from "@/db/schema";
import { syncGroupPersonal } from "./sync";

/**
 * One-time catch-up for the retired "hand-edited" state. Personal copies used
 * to stop following their group record once a member changed the amount or
 * date (`detached_at`); now those fields are read-only, so every copy follows
 * the group again. For each group with such copies this runs the normal sync
 * under the group's row lock, which restores the current share, date and
 * merchant, then clears the marker. Category, note and business are left as
 * the member chose them. Safe to run more than once.
 */
export async function resyncDetachedCopies(): Promise<{ groups: number; copies: number }> {
  const db = getDb();
  const detached = await db
    .select({ id: transactionGroupLinks.transactionId, groupId: transactionGroupLinks.groupId })
    .from(transactionGroupLinks)
    .where(isNotNull(transactionGroupLinks.detachedAt));
  const groupIds = [...new Set(detached.flatMap((d) => (d.groupId ? [d.groupId] : [])))];
  for (const groupId of groupIds)
    await db.transaction(async (tx) => {
      const [group] = await tx.select().from(groups).where(eq(groups.id, groupId)).for("update");
      if (group) await syncGroupPersonal(tx, group, null);
    });
  // Copies whose group is gone, or whose member left, stay at their last
  // amount (as before); they only lose the obsolete marker.
  if (detached.length)
    await db
      .update(transactionGroupLinks)
      .set({ detachedAt: null })
      .where(
        inArray(
          transactionGroupLinks.transactionId,
          detached.map((d) => d.id),
        ),
      );
  return { groups: groupIds.length, copies: detached.length };
}
