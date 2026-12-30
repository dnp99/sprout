import { and, desc, eq, gte, inArray, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb } from "@/db";
import { groupActivity, groupEntries, groupMembers, groups, users } from "@/db/schema";

type EntryKind = "expense" | "income" | "refund";
export type GroupNotificationDetails = {
  actor: string;
  group: string;
} & (
  | { action: EntryKind; deleted?: boolean; amountCents: number; merchant: string }
  | { action: "imported" | "copied" | "added" | "deleted"; count: number }
);

/** Records appearing in or leaving the ledger alert other members; edits don't.
 *  Imports alert too, unless they brought nothing. */
export const NOTIFIED_ACTIONS = new Set([
  "entryAdded",
  "entriesAdded",
  "bulkCopied",
  "entryVoided",
  "bulkVoided",
]);

/** One event that covers several new records, and how its alert describes them. */
const BATCH_ACTIONS: Record<string, "imported" | "copied" | "added"> = {
  imported: "imported",
  bulkCopied: "copied",
  entriesAdded: "added",
};

const isEntryKind = (kind: unknown): kind is EntryKind =>
  kind === "expense" || kind === "income" || kind === "refund";

/** Deleted records are described from the audit copy saved with the deletion:
 * the ledger row is already voided, so the live lookup for additions skips it. */
function deletedDetails(before: unknown) {
  const rows: unknown[] = Array.isArray(before) ? before : [before];
  if (rows.length > 1) return { action: "deleted" as const, count: rows.length };
  const row = rows[0] as { kind?: unknown; amountCents?: unknown; merchant?: unknown } | undefined;
  if (!row || !isEntryKind(row.kind) || typeof row.amountCents !== "number") return null;
  return {
    action: row.kind,
    deleted: true,
    amountCents: row.amountCents,
    merchant: typeof row.merchant === "string" ? row.merchant : "",
  };
}

/** An event with who did it and, for one new record, that record while it still exists. */
const eventColumns = {
  action: groupActivity.action,
  detail: groupActivity.detail,
  memberName: groupMembers.name,
  accountName: users.name,
  kind: groupEntries.kind,
  amountCents: groupEntries.amountCents,
  merchant: groupEntries.merchant,
};
const liveEntry = and(
  eq(groupEntries.id, groupActivity.entityId),
  eq(groupEntries.groupId, groupActivity.groupId),
  isNull(groupEntries.voidedAt),
);
type EventRow = {
  action: string;
  detail: unknown;
  memberName: string;
  accountName: string | null;
  kind: string | null;
  amountCents: number | null;
  merchant: string | null;
};

/** Null when there is nothing to say, such as a new record that was deleted since. */
function describeEvent(event: EventRow, group: string): GroupNotificationDetails | null {
  // The actor recorded the entry; the selected payer may be a different person.
  const actor = event.accountName ?? event.memberName;
  if (event.action === "entryAdded") {
    if (!isEntryKind(event.kind) || event.amountCents === null) return null;
    return {
      actor,
      group,
      action: event.kind,
      amountCents: event.amountCents,
      merchant: event.merchant ?? "",
    };
  }
  if (event.action === "entryVoided" || event.action === "bulkVoided") {
    const deleted = deletedDetails((event.detail as { before?: unknown } | null)?.before);
    return deleted && { actor, group, ...deleted };
  }
  const batch = BATCH_ACTIONS[event.action];
  if (batch) {
    const detail = event.detail as { imported?: number; count?: number } | null;
    const count = event.action === "imported" ? detail?.imported : detail?.count;
    if (typeof count !== "number" || !Number.isInteger(count) || count < 1) return null;
    return { actor, group, action: batch, count };
  }
  return null;
}

/** Resolve the committed audit event only after delivery authorizes the recipient.
 * Reuse its existing dedupe identity instead of persisting financial data in the outbox. */
export async function readGroupNotificationDetails(
  groupId: string,
  group: string,
  dedupeKey: string,
): Promise<GroupNotificationDetails | null> {
  const eventId = /^group:([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/i.exec(dedupeKey)?.[1];
  if (!eventId) return null;
  const [event] = await getDb()
    .select(eventColumns)
    .from(groupActivity)
    .innerJoin(groupMembers, eq(groupMembers.id, groupActivity.actorId))
    .leftJoin(users, eq(users.id, groupMembers.userId))
    .leftJoin(groupEntries, liveEntry)
    .where(
      and(
        eq(groupActivity.id, eventId),
        eq(groupActivity.groupId, groupId),
        eq(groupMembers.groupId, groupId),
      ),
    );
  return event ? describeEvent(event, group) : null;
}

/** What other people did in the groups this person is in now, since they joined each one.
 *  Newest first. Membership is part of the query, so leaving a group takes its news away. */
export async function readGroupNews(userId: string, since: Date, limit: number) {
  const viewer = alias(groupMembers, "viewer");
  const rows = await getDb()
    .select({
      ...eventColumns,
      id: groupActivity.id,
      groupId: groupActivity.groupId,
      groupName: groups.name,
      at: groupActivity.createdAt,
    })
    .from(groupActivity)
    .innerJoin(
      viewer,
      and(
        eq(viewer.groupId, groupActivity.groupId),
        eq(viewer.userId, userId),
        eq(viewer.status, "active"),
      ),
    )
    .innerJoin(groups, and(eq(groups.id, groupActivity.groupId), isNull(groups.archivedAt)))
    .innerJoin(groupMembers, eq(groupMembers.id, groupActivity.actorId))
    .leftJoin(users, eq(users.id, groupMembers.userId))
    .leftJoin(groupEntries, liveEntry)
    .where(
      and(
        inArray(groupActivity.action, [...NOTIFIED_ACTIONS, "imported"]),
        // The actor's account may be gone, which leaves no user to compare.
        sql`${groupMembers.userId} is distinct from ${userId}`,
        gte(groupActivity.createdAt, since),
        gte(groupActivity.createdAt, viewer.createdAt),
      ),
    )
    .orderBy(desc(groupActivity.createdAt))
    .limit(limit);
  return rows.flatMap((row) => {
    const details = describeEvent(row, row.groupName);
    return details ? [{ id: row.id, groupId: row.groupId, at: row.at, details }] : [];
  });
}
