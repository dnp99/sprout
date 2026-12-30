import { randomUUID } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import {
  categories,
  groupCategories,
  groupCategoryPersonalMaps,
  groupMemberPersonalPrefs,
  groupMembers,
  groupPersonalNotices,
  groups,
  transactionGroupLinks,
  transactions,
} from "@/db/schema";
import { ledger, type GroupTx, type MemberRow } from "@/lib/groups/context";
import type { GroupEntry } from "@/lib/groups/dto";
import type { SplitRuleSnapshot } from "@/lib/groups/split-breakdown";
import { readSplitDefaults } from "@/lib/groups/split-repository";
import { GroupError } from "@/lib/groups/validation";
import type { PersonalShareResult } from "./dto";
import {
  memberShareBasis,
  membersToAutoAdd,
  personalAmountCents,
  personalCopyDraft,
  resolvePersonalCategory,
  needsRemovalNotice,
  syncLinkedCopy,
  type ShareBasis,
} from "./share";

type GroupRow = typeof groups.$inferSelect;
/** The signed-in author's own choice from the group Add/Edit modal. */
export type PersonalShareChoice = {
  entryId: string;
  enabled: boolean;
  /** Undefined = resolve from remembered maps / same name / default. */
  personalCategoryId?: string | null;
};
export type SyncOptions = {
  /** Group entries created by this write; other members' settings may add copies. */
  newEntryIds?: string[];
  choice?: PersonalShareChoice;
  /** A saved refund reports its effect on the author's copy of the original. */
  focusEntryId?: string;
};

/** Everything share math needs, read under the caller's group lock. */
export async function readShareState(tx: GroupTx, group: GroupRow) {
  const members = await tx.select().from(groupMembers).where(eq(groupMembers.groupId, group.id));
  const groupCats = await tx
    .select()
    .from(groupCategories)
    .where(eq(groupCategories.groupId, group.id));
  const splits = await readSplitDefaults(tx, group.id, group.splitMethod, members);
  const { entries } = await ledger(tx, group.id);
  const rules: SplitRuleSnapshot = {
    members: members.map(({ id, name, role, status, userId }) => ({
      id,
      name,
      role,
      status,
      userId,
    })),
    categories: groupCats,
    ...splits,
  };
  return { members, groupCats, entries, rules };
}

export async function insertCopy(
  tx: GroupTx,
  userId: string,
  group: GroupRow,
  entry: GroupEntry,
  basis: ShareBasis,
  categoryId: string | null,
  origin: "mine" | "others",
) {
  const id = randomUUID();
  // Ids are generated here so the copy and its link are written in one pass
  // without relying on RETURNING order.
  await tx.insert(transactions).values({
    id,
    userId,
    categoryId,
    kind: "expense",
    source: "group",
    ...personalCopyDraft(entry, basis, group.name),
  });
  await tx.insert(transactionGroupLinks).values({
    transactionId: id,
    userId,
    groupId: group.id,
    groupEntryId: entry.id,
    origin,
    shareBasis: basis,
  });
  return id;
}

/**
 * Bring every Personal copy linked to this group in line with the group ledger,
 * then apply the author's own choice and other members' auto-add settings.
 * Runs inside the group write's transaction: if any personal write fails the
 * whole save fails, so there is never a half-saved state. Group rows are only
 * read here, never written.
 */
export async function syncGroupPersonal(
  tx: GroupTx,
  group: GroupRow,
  actor: MemberRow | null,
  options: SyncOptions = {},
): Promise<PersonalShareResult | null> {
  const { members, groupCats, entries, rules } = await readShareState(tx, group);
  const memberByUser = new Map(members.filter((m) => m.userId).map((m) => [m.userId!, m]));
  const links = await tx
    .select({ link: transactionGroupLinks, txn: transactions })
    .from(transactionGroupLinks)
    .innerJoin(transactions, eq(transactions.id, transactionGroupLinks.transactionId))
    .where(eq(transactionGroupLinks.groupId, group.id));

  for (const { link, txn } of links) {
    const member = memberByUser.get(link.userId);
    // A member who left keeps their copies, frozen at the last synced amount.
    if (!member || member.status !== "active" || !link.groupEntryId) continue;
    const entry = entries.find((e) => e.id === link.groupEntryId);
    const basis = entry ? memberShareBasis(rules, entries, entry.id, member.id) : null;
    const action = syncLinkedCopy(link, txn, entry, basis, group.name);
    if (action.type === "delete") {
      await tx.delete(transactions).where(eq(transactions.id, txn.id));
      if (needsRemovalNotice(link.userId, actor?.userId))
        await tx.insert(groupPersonalNotices).values({
          userId: link.userId,
          groupId: group.id,
          kind: "voided",
          merchant: txn.merchant,
          groupName: group.name,
        });
    } else if (action.type === "update") {
      await tx
        .update(transactions)
        .set({ ...action.values, updatedAt: new Date() })
        .where(eq(transactions.id, txn.id));
      await tx
        .update(transactionGroupLinks)
        // Clears the retired "hand-edited" marker too (see resyncDetachedCopies).
        .set({ shareBasis: action.basis, detachedAt: null })
        .where(eq(transactionGroupLinks.transactionId, link.transactionId));
    }
  }

  const result =
    actor && options.choice
      ? await applyAuthorChoice(tx, group, actor, options.choice, { entries, rules, groupCats })
      : null;
  await autoAddForOthers(tx, group, members, groupCats, entries, rules, options.newEntryIds ?? []);
  if (result || !actor?.userId || !options.focusEntryId) return result;
  return ownCopyResult(tx, actor.userId, options.focusEntryId, "updated");
}

async function ownCopyResult(
  tx: GroupTx,
  userId: string,
  entryId: string,
  action: PersonalShareResult["action"],
): Promise<PersonalShareResult | null> {
  const [row] = await tx
    .select({ txn: transactions })
    .from(transactionGroupLinks)
    .innerJoin(transactions, eq(transactions.id, transactionGroupLinks.transactionId))
    .where(
      and(
        eq(transactionGroupLinks.userId, userId),
        eq(transactionGroupLinks.groupEntryId, entryId),
      ),
    );
  return row
    ? {
        action,
        transactionId: row.txn.id,
        amountCents: row.txn.amountCents,
        categoryId: row.txn.categoryId,
      }
    : null;
}

/** "Checked by default" becomes the member's last choice in this group. */
export async function rememberChoice(
  tx: GroupTx,
  memberId: string,
  userId: string,
  lastChecked: boolean,
) {
  await tx
    .insert(groupMemberPersonalPrefs)
    .values({ memberId, userId, lastChecked })
    .onConflictDoUpdate({ target: groupMemberPersonalPrefs.memberId, set: { lastChecked } });
}

async function applyAuthorChoice(
  tx: GroupTx,
  group: GroupRow,
  actor: MemberRow,
  choice: PersonalShareChoice,
  { entries, rules, groupCats }: Omit<Awaited<ReturnType<typeof readShareState>>, "members">,
): Promise<PersonalShareResult | null> {
  const userId = actor.userId;
  if (!userId) return null;
  const entry = entries.find((e) => e.id === choice.entryId);
  if (!entry || entry.kind !== "expense" || entry.voidedAt) return null;
  await rememberChoice(tx, actor.id, userId, choice.enabled);
  const [existing] = await tx
    .select({ link: transactionGroupLinks, txn: transactions })
    .from(transactionGroupLinks)
    .innerJoin(transactions, eq(transactions.id, transactionGroupLinks.transactionId))
    .where(
      and(
        eq(transactionGroupLinks.userId, userId),
        eq(transactionGroupLinks.groupEntryId, entry.id),
      ),
    );
  if (!choice.enabled) {
    if (!existing) return null;
    await tx.delete(transactions).where(eq(transactions.id, existing.txn.id));
    return {
      action: "removed",
      transactionId: null,
      amountCents: existing.txn.amountCents,
      categoryId: existing.txn.categoryId,
    };
  }
  const own = await tx
    .select({ id: categories.id, name: categories.name })
    .from(categories)
    .where(eq(categories.userId, userId));
  if (choice.personalCategoryId && !own.some((c) => c.id === choice.personalCategoryId))
    throw new GroupError("Choose one of your Personal categories.");
  if (choice.personalCategoryId && entry.categoryId)
    await tx
      .insert(groupCategoryPersonalMaps)
      .values({
        userId,
        groupCategoryId: entry.categoryId,
        personalCategoryId: choice.personalCategoryId,
      })
      .onConflictDoUpdate({
        target: [groupCategoryPersonalMaps.userId, groupCategoryPersonalMaps.groupCategoryId],
        set: { personalCategoryId: choice.personalCategoryId },
      });
  if (existing) {
    if (choice.personalCategoryId !== undefined)
      await tx
        .update(transactions)
        .set({ categoryId: choice.personalCategoryId, updatedAt: new Date() })
        .where(eq(transactions.id, existing.txn.id));
    return ownCopyResult(tx, userId, entry.id, "updated");
  }
  const basis = memberShareBasis(rules, entries, entry.id, actor.id);
  if (!basis || basis.shareCents <= 0) return null;
  const categoryId =
    choice.personalCategoryId !== undefined
      ? choice.personalCategoryId
      : resolvePersonalCategory(
          groupCats.find((c) => c.id === entry.categoryId),
          await categoryMaps(tx, [userId]).then((m) => m.get(userId) ?? {}),
          (await prefsFor(tx, [actor.id]))[actor.id]?.defaultCategoryId ?? null,
          own,
        );
  const id = await insertCopy(tx, userId, group, entry, basis, categoryId, "mine");
  return {
    action: "added",
    transactionId: id,
    amountCents: personalAmountCents(basis),
    categoryId,
  };
}

export async function prefsFor(tx: GroupTx, memberIds: string[]) {
  if (!memberIds.length) return {};
  const rows = await tx
    .select()
    .from(groupMemberPersonalPrefs)
    .where(inArray(groupMemberPersonalPrefs.memberId, memberIds));
  return Object.fromEntries(rows.map((r) => [r.memberId, r]));
}

export async function categoryMaps(tx: GroupTx, userIds: string[]) {
  const result = new Map<string, Record<string, string>>();
  if (!userIds.length) return result;
  const rows = await tx
    .select()
    .from(groupCategoryPersonalMaps)
    .where(inArray(groupCategoryPersonalMaps.userId, userIds));
  for (const r of rows)
    result.set(r.userId, { ...result.get(r.userId), [r.groupCategoryId]: r.personalCategoryId });
  return result;
}

/** Other members' copies, decided only by each member's own settings. */
async function autoAddForOthers(
  tx: GroupTx,
  group: GroupRow,
  members: MemberRow[],
  groupCats: (typeof groupCategories.$inferSelect)[],
  entries: GroupEntry[],
  rules: SplitRuleSnapshot,
  newEntryIds: string[],
) {
  const fresh = entries.filter((e) => newEntryIds.includes(e.id));
  if (!fresh.length) return;
  const prefs = await prefsFor(
    tx,
    members.map((m) => m.id),
  );
  const targets = fresh.flatMap((entry) =>
    membersToAutoAdd(entry, members, prefs).map((t) => ({ entry, ...t })),
  );
  if (!targets.length) return;
  const userIds = [...new Set(targets.map((t) => t.userId))];
  const maps = await categoryMaps(tx, userIds);
  const own = await tx
    .select({ id: categories.id, name: categories.name, userId: categories.userId })
    .from(categories)
    .where(inArray(categories.userId, userIds));
  const noticed = new Set(
    (
      await tx
        .select({ userId: groupPersonalNotices.userId })
        .from(groupPersonalNotices)
        .where(
          and(
            eq(groupPersonalNotices.groupId, group.id),
            eq(groupPersonalNotices.kind, "othersAdded"),
            inArray(groupPersonalNotices.userId, userIds),
          ),
        )
    ).map((r) => r.userId),
  );
  for (const { entry, memberId, userId } of targets) {
    const basis = memberShareBasis(rules, entries, entry.id, memberId);
    if (!basis || basis.shareCents <= 0) continue;
    const categoryId = resolvePersonalCategory(
      groupCats.find((c) => c.id === entry.categoryId),
      maps.get(userId) ?? {},
      prefs[memberId]?.defaultCategoryId ?? null,
      own.filter((c) => c.userId === userId),
    );
    await insertCopy(tx, userId, group, entry, basis, categoryId, "others");
    // Because this is on by default, each member is told once per group.
    if (!noticed.has(userId)) {
      noticed.add(userId);
      await tx.insert(groupPersonalNotices).values({
        userId,
        groupId: group.id,
        kind: "othersAdded",
        merchant: entry.merchant,
        groupName: group.name,
      });
    }
  }
}
