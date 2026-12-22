import { and, eq, inArray, sql } from "drizzle-orm";
import { groupEntries } from "@/db/schema";
import { activity, type GroupTx } from "./context";
import type { GroupEntry } from "./dto";
import { splitSnapshot } from "./split";
import { reviewSplitEdit } from "./split-edits";

/** Manual, rule and AI category edits must preserve the same split-review and audit rules. */
export async function applyBulkPatch(
  tx: GroupTx,
  groupId: string,
  actorId: string,
  selected: GroupEntry[],
  patch: { categoryId?: string | null; occurredOn?: string; voidedAt?: Date },
  deleting: boolean,
  reason: string,
  source?: string,
) {
  if (!deleting)
    for (const entry of selected)
      await reviewSplitEdit(tx, groupId, entry, { ...splitSnapshot(entry), ...patch });
  await tx
    .update(groupEntries)
    .set({ ...patch, version: sql`${groupEntries.version} + 1`, updatedAt: new Date() })
    .where(
      and(
        eq(groupEntries.groupId, groupId),
        inArray(
          groupEntries.id,
          selected.map((e) => e.id),
        ),
      ),
    );
  await activity(tx, groupId, actorId, deleting ? "bulkVoided" : "bulkEdited", null, {
    before: selected,
    after: patch,
    reason,
    ...(source ? { source } : {}),
  });
}
