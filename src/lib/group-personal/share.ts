import type { ShareBasis } from "@/db/group-personal-schema";
import { refundShares } from "@/lib/groups/accounting";
import type { GroupEntry, GroupMember, GroupShare } from "@/lib/groups/dto";
import { savedSplit } from "@/lib/groups/split";
import { expenseRuleShares, type SplitRuleSnapshot } from "@/lib/groups/split-breakdown";
import { normalizeOccurredAtInput } from "@/lib/transactions/occurredAt";
import { DEFAULT_PERSONAL_PREFS, type PersonalPrefs } from "./dto";

/**
 * Pure rules for plan 036 ("Add my share to Personal"). Personal reflects what a
 * member *consumed*, not what they paid: fronting $100 for a 40% split is $40 of
 * personal spending; the other $60 is a debt that Split & settle tracks.
 */

export type { ShareBasis };

const byDateThenId = (a: GroupEntry, b: GroupEntry) =>
  a.occurredOn.localeCompare(b.occurredOn) || a.id.localeCompare(b.id);

/** The expense's per-member shares: the saved split result first (what Split &
 * settle actually applied), otherwise the estimate from the record's own split or
 * its category rule. The estimate
 * ignores the payer so shared-funds expenses still reach each member. */
function expenseShares(
  rules: SplitRuleSnapshot,
  entry: GroupEntry,
): { shares: GroupShare[]; source: ShareBasis["source"] } | null {
  const saved = savedSplit(entry)?.snapshot.shares;
  if (saved?.length) return { shares: saved, source: "saved" };
  const estimate = expenseRuleShares(rules, entry);
  return estimate ? { shares: estimate, source: "estimate" } : null;
}

/** A member's share of one expense, net of their share of its linked refunds.
 * Returns null when no share can be computed (voided, not an expense, or the
 * group's split rules are currently invalid) — callers then leave copies alone. */
export function memberShareBasis(
  rules: SplitRuleSnapshot,
  entries: GroupEntry[],
  entryId: string,
  memberId: string,
): ShareBasis | null {
  const entry = entries.find((e) => e.id === entryId);
  if (!entry || entry.voidedAt || entry.kind !== "expense") return null;
  const resolved = expenseShares(rules, entry);
  if (!resolved) return null;
  const mine = resolved.shares.find((s) => s.memberId === memberId);
  // Refunds reuse Split & settle's capacity caps, in the same order, so a member
  // is never refunded more than their original share across partial refunds.
  const prior: GroupShare[] = [];
  let refundShareCents = 0;
  for (const refund of entries
    .filter((e) => !e.voidedAt && e.refundOf === entry.id)
    .sort(byDateThenId)) {
    let allocated = savedSplit(refund)?.snapshot.shares ?? [];
    if (!allocated.length) {
      try {
        allocated = refundShares(refund.amountCents, resolved.shares, prior);
      } catch {
        allocated = [];
      }
    }
    prior.push(...allocated);
    refundShareCents += allocated.find((s) => s.memberId === memberId)?.amountCents ?? 0;
  }
  const shareCents = mine?.amountCents ?? 0;
  // Custom splits weigh by cents or parts; the stored basis is always basis points.
  const totalWeight = resolved.shares.reduce((n, s) => n + s.weight, 0);
  return {
    totalCents: Math.abs(entry.amountCents),
    shareCents,
    refundShareCents: Math.min(refundShareCents, shareCents),
    weight: totalWeight ? Math.round(((mine?.weight ?? 0) * 10000) / totalWeight) : 0,
    source: resolved.source,
  };
}

/** Signed personal cents for a basis: always an expense (≤ 0). */
export const personalAmountCents = (basis: ShareBasis) => basis.refundShareCents - basis.shareCents;

/** The personal `transactions` values for a copy. No server-formatted note is
 * stored: the UI renders the "your 40% of $100" detail from the link's basis in
 * the reader's own language. */
export function personalCopyDraft(
  entry: Pick<GroupEntry, "merchant" | "occurredOn">,
  basis: ShareBasis,
  groupName: string,
) {
  return {
    // Group records may have no description, but Personal rows need a
    // merchant to stay editable: fall back to the group's name.
    merchant: entry.merchant.trim() || groupName,
    amountCents: personalAmountCents(basis),
    occurredAt: new Date(normalizeOccurredAtInput(entry.occurredOn) ?? entry.occurredOn),
  };
}

type NamedCategory = { id: string; name: string };
/** Remembered choice → same-name personal category → the member's default →
 * Uncategorized (null). Only the member's own categories are ever candidates. */
export function resolvePersonalCategory(
  groupCategory: NamedCategory | null | undefined,
  maps: Record<string, string>,
  defaultCategoryId: string | null,
  personalCategories: NamedCategory[],
): string | null {
  const own = (id: string | null | undefined) =>
    id && personalCategories.some((c) => c.id === id) ? id : null;
  if (groupCategory) {
    const remembered = own(maps[groupCategory.id]);
    if (remembered) return remembered;
    const name = groupCategory.name.trim().toLocaleLowerCase();
    const sameName = personalCategories.find((c) => c.name.trim().toLocaleLowerCase() === name);
    if (sameName) return sameName.id;
  }
  return own(defaultCategoryId);
}

export type LinkState = { shareBasis: ShareBasis };
export type CopyState = { amountCents: number; merchant: string; occurredAt: Date };
export type SyncAction =
  { type: "skip" } | { type: "delete" } | { type: "update"; basis: ShareBasis; values: CopyState };

/** What a group write means for one linked copy. Personal can't change a
 * copy's amount, date or type, so every linked copy follows the group record; a
 * voided record removes the copy; invalid split rules keep the last good amount
 * rather than guessing. */
export function syncLinkedCopy(
  link: LinkState,
  copy: CopyState,
  entry: GroupEntry | undefined,
  basis: ShareBasis | null,
  groupName: string,
): SyncAction {
  if (!entry) return { type: "skip" };
  if (entry.voidedAt) return { type: "delete" };
  if (!basis) return { type: "skip" };
  const values = personalCopyDraft(entry, basis, groupName);
  const changed =
    values.amountCents !== copy.amountCents ||
    values.merchant !== copy.merchant ||
    values.occurredAt.getTime() !== copy.occurredAt.getTime() ||
    JSON.stringify(basis) !== JSON.stringify(link.shareBasis);
  return changed ? { type: "update", basis, values } : { type: "skip" };
}

/** Whoever deletes a group record already gets a toast, so only the other
 * members are told that their Personal copy went with it. */
export const needsRemovalNotice = (ownerId: string, deletedBy: string | null | undefined) =>
  ownerId !== deletedBy;

/** Other members whose own settings ask for shares of records they didn't
 * write. The author's choices never decide anything for another member. */
export function membersToAutoAdd(
  entry: Pick<GroupEntry, "kind" | "voidedAt" | "authorId">,
  members: Pick<GroupMember, "id" | "status" | "userId">[],
  prefsByMember: Record<string, Partial<PersonalPrefs>>,
): { memberId: string; userId: string }[] {
  if (entry.kind !== "expense" || entry.voidedAt) return [];
  return members.flatMap((m) =>
    m.userId &&
    m.status === "active" &&
    m.id !== entry.authorId &&
    (prefsByMember[m.id]?.addFromOthers ?? DEFAULT_PERSONAL_PREFS.addFromOthers)
      ? [{ memberId: m.id, userId: m.userId }]
      : [],
  );
}
