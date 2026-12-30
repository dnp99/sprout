import { queueGroupActivity } from "@/lib/notifications/outbox";
import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import {
  groups,
  groupMembers,
  groupEntries,
  groupEntryShares,
  groupEntrySplits,
  groupEntrySplitValues,
  groupSplitResults,
  groupRepayments,
  groupActivity,
  users,
} from "@/db/schema";
import type { CustomSplit, CustomSplitMethod, GroupEntry, GroupRepayment } from "./dto";
import { GroupError } from "./validation";

export type GroupTx = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];
export type MemberRow = typeof groupMembers.$inferSelect;

/** User-before-group locking also serializes writes against account deletion. */
export async function lockUser(tx: GroupTx, userId: string) {
  const [user] = await tx.select().from(users).where(eq(users.id, userId)).for("update");
  if (!user) throw new GroupError("Please sign in again.", 401);
  return user;
}
export async function groupContext(tx: GroupTx, userId: string, groupId: string, write = false) {
  if (write) await lockUser(tx, userId);
  const [group] = await tx
    .select()
    .from(groups)
    .where(eq(groups.id, groupId))
    .for(write ? "update" : "share");
  const [actor] = await tx
    .select()
    .from(groupMembers)
    .where(
      and(
        eq(groupMembers.groupId, groupId),
        eq(groupMembers.userId, userId),
        eq(groupMembers.status, "active"),
      ),
    );
  if (!group || !actor) throw new GroupError("Group unavailable or access removed.", 404);
  return { group, actor };
}
/** Records appearing in or leaving the ledger alert other members; edits don't. */
const NOTIFIED_ACTIONS = new Set([
  "entryAdded",
  "entriesAdded",
  "bulkCopied",
  "entryVoided",
  "bulkVoided",
]);
export function owner(actor: MemberRow) {
  if (actor.role !== "owner") throw new GroupError("Only the group owner can do this.", 403);
}
export async function activity(
  tx: GroupTx,
  groupId: string,
  actorId: string,
  action: string,
  entityId: string | null,
  detail: unknown = {},
) {
  const [event] = await tx
    .insert(groupActivity)
    .values({ groupId, actorId, action, entityId, detail })
    .returning({ id: groupActivity.id });
  const imported =
    action === "imported" &&
    typeof detail === "object" &&
    detail !== null &&
    Number((detail as { imported?: number }).imported) > 0;
  if (NOTIFIED_ACTIONS.has(action) || imported)
    await queueGroupActivity(tx, groupId, actorId, event.id);
}
/** Dates are serialized once at the boundary, never left as driver-specific values. */
export async function ledger(tx: GroupTx, groupId: string) {
  const rows = await tx.select().from(groupEntries).where(eq(groupEntries.groupId, groupId));
  const shares = rows.length
    ? await tx
        .select()
        .from(groupEntryShares)
        .where(
          inArray(
            groupEntryShares.entryId,
            rows.map((e) => e.id),
          ),
        )
    : [];
  const results = await tx
    .select()
    .from(groupSplitResults)
    .where(eq(groupSplitResults.groupId, groupId));
  const customRows = await tx
    .select({
      entryId: groupEntrySplits.entryId,
      method: groupEntrySplits.method,
      memberId: groupEntrySplitValues.memberId,
      value: groupEntrySplitValues.value,
    })
    .from(groupEntrySplits)
    .innerJoin(groupEntrySplitValues, eq(groupEntrySplitValues.entryId, groupEntrySplits.entryId))
    .where(eq(groupEntrySplits.groupId, groupId))
    // A stable order keeps receipts, audit history and rendered rows comparable.
    .orderBy(groupEntrySplitValues.memberId);
  const customSplits = new Map<string, CustomSplit>();
  for (const { entryId, method, memberId, value } of customRows) {
    const split = customSplits.get(entryId) ?? {
      method: method as CustomSplitMethod,
      values: [],
    };
    split.values.push({ memberId, value });
    customSplits.set(entryId, split);
  }
  const entries: GroupEntry[] = rows.map((e) => ({
    ...e,
    customSplit: customSplits.get(e.id) ?? null,
    splitResult: (() => {
      const result = results.find((r) => r.entryId === e.id);
      return result
        ? {
            snapshot: result.snapshot,
            review: result.review as "current" | "pending" | "excluded",
            reviewedVersion: result.reviewedVersion,
            calculatedAt: result.calculatedAt.toISOString(),
          }
        : null;
    })(),
    createdAt: e.createdAt.toISOString(),
    updatedAt: e.updatedAt.toISOString(),
    roundupSweptAt: e.roundupSweptAt?.toISOString() ?? null,
    voidedAt: e.voidedAt?.toISOString() ?? null,
    shares: shares
      .filter((s) => s.entryId === e.id)
      .map(({ memberId, amountCents, weight }) => ({ memberId, amountCents, weight })),
  }));
  const payments = await tx
    .select()
    .from(groupRepayments)
    .where(eq(groupRepayments.groupId, groupId));
  const repayments: GroupRepayment[] = payments.map((r) => ({
    ...r,
    reversedAt: r.reversedAt?.toISOString() ?? null,
  }));
  return { entries, repayments };
}
