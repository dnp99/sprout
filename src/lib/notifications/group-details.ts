import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { groupActivity, groupEntries, groupMembers, users } from "@/db/schema";

type EntryKind = "expense" | "income" | "refund";
export type GroupNotificationDetails = {
  actor: string;
  group: string;
} & (
  | { action: EntryKind; deleted?: boolean; amountCents: number; merchant: string }
  | { action: "imported" | "copied" | "added" | "deleted"; count: number }
);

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

/** Resolve the committed audit event only after delivery authorizes the recipient.
 * Reuse its existing dedupe identity instead of persisting financial data in the outbox. */
export async function readGroupNotificationDetails(
  groupId: string,
  group: string,
  dedupeKey: string,
): Promise<GroupNotificationDetails | null> {
  const eventId = /^group:([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/i.exec(dedupeKey)?.[1];
  if (!eventId) return null;
  const db = getDb();
  const [event] = await db
    .select({
      action: groupActivity.action,
      entityId: groupActivity.entityId,
      detail: groupActivity.detail,
      memberName: groupMembers.name,
      accountName: users.name,
    })
    .from(groupActivity)
    .innerJoin(groupMembers, eq(groupMembers.id, groupActivity.actorId))
    .leftJoin(users, eq(users.id, groupMembers.userId))
    .where(
      and(
        eq(groupActivity.id, eventId),
        eq(groupActivity.groupId, groupId),
        eq(groupMembers.groupId, groupId),
      ),
    );
  if (!event) return null;
  // The actor recorded the entry; the selected payer may be a different person.
  const actor = event.accountName ?? event.memberName;
  if (event.action === "entryAdded" && event.entityId) {
    const [entry] = await db
      .select({
        kind: groupEntries.kind,
        amountCents: groupEntries.amountCents,
        merchant: groupEntries.merchant,
      })
      .from(groupEntries)
      .where(
        and(
          eq(groupEntries.id, event.entityId),
          eq(groupEntries.groupId, groupId),
          isNull(groupEntries.voidedAt),
        ),
      );
    if (!entry || !isEntryKind(entry.kind)) return null;
    return {
      actor,
      group,
      action: entry.kind,
      amountCents: entry.amountCents,
      merchant: entry.merchant,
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
