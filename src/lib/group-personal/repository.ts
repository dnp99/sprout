import { and, desc, eq, inArray, isNull } from "drizzle-orm";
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
import { MAX_NOTICES } from "./validation";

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
    });
  return result;
}

export async function listUnseenNotices(userId: string): Promise<GroupPersonalNotice[]> {
  const rows = await getDb()
    .select()
    .from(groupPersonalNotices)
    .where(and(eq(groupPersonalNotices.userId, userId), isNull(groupPersonalNotices.seenAt)))
    .orderBy(desc(groupPersonalNotices.createdAt))
    // The most one dismissal may send, so a summary card's close clears all it shows.
    .limit(MAX_NOTICES);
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
