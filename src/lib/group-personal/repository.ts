import { and, eq, inArray, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import {
  categories,
  groupCategoryPersonalMaps,
  groupMemberPersonalPrefs,
  groupPersonalNotices,
  groups,
  transactionGroupLinks,
  transactions,
} from "@/db/schema";
import { groupContext, type GroupTx, type MemberRow } from "@/lib/groups/context";
import { GroupError } from "@/lib/groups/validation";
import {
  DEFAULT_PERSONAL_PREFS,
  type GroupPersonalContext,
  type GroupPersonalNotice,
  type PersonalPrefs,
  type TransactionGroupLink,
} from "./dto";
import { memberShareBasis, personalCopyDraft } from "./share";
import { readShareState } from "./sync";

type Db = ReturnType<typeof getDb> | GroupTx;

/** Requester-only prefs: an absent row means every plan-036 default. */
export async function readPersonalPrefs(db: Db, memberId: string): Promise<PersonalPrefs> {
  const [row] = await db
    .select()
    .from(groupMemberPersonalPrefs)
    .where(eq(groupMemberPersonalPrefs.memberId, memberId));
  return row
    ? {
        showOption: row.showOption,
        lastChecked: row.lastChecked,
        addFromOthers: row.addFromOthers,
        defaultCategoryId: row.defaultCategoryId,
      }
    : { ...DEFAULT_PERSONAL_PREFS };
}

/** The requesting member's own Personal context for a group snapshot. */
export async function groupPersonalContext(
  tx: GroupTx,
  actor: MemberRow,
): Promise<GroupPersonalContext> {
  if (!actor.userId) return { prefs: DEFAULT_PERSONAL_PREFS, linkedEntryIds: [], categoryMaps: {} };
  const links = await tx
    .select({ entryId: transactionGroupLinks.groupEntryId })
    .from(transactionGroupLinks)
    .where(
      and(
        eq(transactionGroupLinks.userId, actor.userId),
        eq(transactionGroupLinks.groupId, actor.groupId),
      ),
    );
  const maps = await tx
    .select()
    .from(groupCategoryPersonalMaps)
    .where(eq(groupCategoryPersonalMaps.userId, actor.userId));
  return {
    prefs: await readPersonalPrefs(tx, actor.id),
    linkedEntryIds: links.flatMap((l) => (l.entryId ? [l.entryId] : [])),
    categoryMaps: Object.fromEntries(maps.map((m) => [m.groupCategoryId, m.personalCategoryId])),
  };
}

/** Save Group Settings → "My Personal ledger". Turning anything off never
 * deletes existing copies; it only stops new ones. */
export async function savePersonalPrefs(userId: string, groupId: string, prefs: PersonalPrefs) {
  return getDb().transaction(async (tx) => {
    const { actor } = await groupContext(tx, userId, groupId);
    if (prefs.defaultCategoryId) {
      const [own] = await tx
        .select({ id: categories.id })
        .from(categories)
        .where(and(eq(categories.id, prefs.defaultCategoryId), eq(categories.userId, userId)));
      if (!own) throw new GroupError("Choose one of your Personal categories.");
    }
    await tx
      .insert(groupMemberPersonalPrefs)
      .values({ memberId: actor.id, userId, ...prefs })
      .onConflictDoUpdate({ target: groupMemberPersonalPrefs.memberId, set: prefs });
    return groupPersonalSummary(tx, userId, groupId, actor.id);
  });
}

export async function getPersonalSettings(userId: string, groupId: string) {
  return getDb().transaction(async (tx) => {
    const { actor } = await groupContext(tx, userId, groupId);
    return groupPersonalSummary(tx, userId, groupId, actor.id);
  });
}

async function groupPersonalSummary(
  tx: GroupTx,
  userId: string,
  groupId: string,
  memberId: string,
) {
  const links = await tx
    .select({ id: transactionGroupLinks.transactionId })
    .from(transactionGroupLinks)
    .where(
      and(eq(transactionGroupLinks.userId, userId), eq(transactionGroupLinks.groupId, groupId)),
    );
  return { prefs: await readPersonalPrefs(tx, memberId), linkedCount: links.length };
}

/** "Remove linked shares from Personal": deletes only the member's own copies
 * for this group. Group records are untouched. */
export async function removeLinkedShares(userId: string, groupId: string) {
  return getDb().transaction(async (tx) => {
    await groupContext(tx, userId, groupId);
    const links = await tx
      .select({ id: transactionGroupLinks.transactionId })
      .from(transactionGroupLinks)
      .where(
        and(eq(transactionGroupLinks.userId, userId), eq(transactionGroupLinks.groupId, groupId)),
      );
    if (links.length)
      await tx.delete(transactions).where(
        and(
          eq(transactions.userId, userId),
          inArray(
            transactions.id,
            links.map((l) => l.id),
          ),
        ),
      );
    return { removed: links.length };
  });
}

/** Re-link a hand-edited copy: recompute from the group record and resume sync.
 * Requires current membership — a former member's copy stays as it is. */
export async function resyncLinkedCopy(userId: string, transactionId: string) {
  return getDb().transaction(async (tx) => {
    const [link] = await tx
      .select()
      .from(transactionGroupLinks)
      .where(
        and(
          eq(transactionGroupLinks.transactionId, transactionId),
          eq(transactionGroupLinks.userId, userId),
        ),
      );
    if (!link?.groupId || !link.groupEntryId)
      throw new GroupError("This share is no longer linked to a group record.", 404);
    const { group, actor } = await groupContext(tx, userId, link.groupId, true);
    const { entries, rules } = await readShareState(tx, group);
    const entry = entries.find((e) => e.id === link.groupEntryId);
    const basis = entry ? memberShareBasis(rules, entries, entry.id, actor.id) : null;
    if (!entry || !basis)
      throw new GroupError("The group record can't be shared right now. Try again later.", 409);
    await tx
      .update(transactions)
      .set({ ...personalCopyDraft(entry, basis, group.name), updatedAt: new Date() })
      .where(eq(transactions.id, transactionId));
    await tx
      .update(transactionGroupLinks)
      .set({ shareBasis: basis, detachedAt: null })
      .where(eq(transactionGroupLinks.transactionId, transactionId));
    return { id: transactionId };
  });
}

/** Personal edits to a copy's amount or date stop group sync for that row. */
export async function detachIfHandEdited(
  db: Db,
  userId: string,
  transactionId: string,
  before: { amountCents: number; occurredAt: Date },
  after: { amountCents?: number; occurredAt?: string },
) {
  const amountChanged = after.amountCents !== undefined && after.amountCents !== before.amountCents;
  const dateChanged =
    after.occurredAt !== undefined &&
    new Date(after.occurredAt).getTime() !== before.occurredAt.getTime();
  if (!amountChanged && !dateChanged) return;
  await db
    .update(transactionGroupLinks)
    .set({ detachedAt: new Date() })
    .where(
      and(
        eq(transactionGroupLinks.transactionId, transactionId),
        eq(transactionGroupLinks.userId, userId),
        isNull(transactionGroupLinks.detachedAt),
      ),
    );
}

/** Link details for a user's personal rows, keyed by transaction id. */
export async function linksForTransactions(
  db: Db,
  userId: string,
  ids: string[],
): Promise<Map<string, TransactionGroupLink>> {
  const result = new Map<string, TransactionGroupLink>();
  if (!ids.length) return result;
  const rows = await db
    .select({ link: transactionGroupLinks, groupName: groups.name })
    .from(transactionGroupLinks)
    .leftJoin(groups, eq(groups.id, transactionGroupLinks.groupId))
    .where(
      and(
        eq(transactionGroupLinks.userId, userId),
        inArray(transactionGroupLinks.transactionId, ids),
      ),
    );
  for (const { link, groupName } of rows)
    result.set(link.transactionId, {
      groupId: link.groupId,
      groupName: groupName ?? null,
      groupEntryId: link.groupEntryId,
      origin: link.origin === "others" ? "others" : "mine",
      basis: link.shareBasis,
      detached: !!link.detachedAt,
    });
  return result;
}

export async function listUnseenNotices(userId: string): Promise<GroupPersonalNotice[]> {
  const rows = await getDb()
    .select()
    .from(groupPersonalNotices)
    .where(and(eq(groupPersonalNotices.userId, userId), isNull(groupPersonalNotices.seenAt)))
    .orderBy(groupPersonalNotices.createdAt)
    .limit(20);
  return rows.map((r) => ({
    id: r.id,
    kind: r.kind === "voided" ? "voided" : "othersAdded",
    merchant: r.merchant,
    groupName: r.groupName,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function markNoticesSeen(userId: string, ids: string[]) {
  if (!ids.length) return;
  await getDb()
    .update(groupPersonalNotices)
    .set({ seenAt: new Date() })
    .where(and(eq(groupPersonalNotices.userId, userId), inArray(groupPersonalNotices.id, ids)));
}
