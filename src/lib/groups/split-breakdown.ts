import { allocate } from "./accounting";
import { customSplitIssue, customWeights, entryCustomSplit } from "./custom-split";
import type { GroupEntry, GroupShare, GroupSnapshot, SplitSnapshot } from "./dto";
import {
  equalWeights,
  resolveWeights,
  savedSplit,
  snapshotSplitRules,
  validWeights,
} from "./split";

export type SplitBreakdown = {
  kind: "estimated" | "saved";
  shares: GroupShare[];
  /** The record has its own split instead of following its category rule. */
  custom?: boolean;
};
export type SplitRuleSnapshot = Pick<
  GroupSnapshot,
  "members" | "categories" | "splitDefaults" | "categorySplits" | "categorySplitRules"
>;

function activeMemberIds(data: SplitRuleSnapshot) {
  return data.members.filter((member) => member.status === "active").map(({ id }) => id);
}
function validCategoryWeights(data: SplitRuleSnapshot, categoryId: string | null) {
  const active = activeMemberIds(data);
  const baseline =
    data.splitDefaults.method === "equal"
      ? equalWeights(data.members)
      : data.splitDefaults.participants;
  const weights = resolveWeights(categoryId, data.categories, snapshotSplitRules(data), baseline);
  return validWeights(baseline, active) && validWeights(weights, active) ? weights : null;
}

type SplitSource = Pick<GroupEntry, "kind" | "amountCents" | "categoryId" | "customSplit">;
/** Null when neither the record's own split nor its rule can be applied today. */
function validEntryWeights(data: SplitRuleSnapshot, entry: SplitSource) {
  const custom = entryCustomSplit(entry);
  if (!custom) return validCategoryWeights(data, entry.categoryId);
  return customSplitIssue(custom, entry.amountCents, activeMemberIds(data))
    ? null
    : customWeights(custom);
}

/** Drafts use the same inherited weights and cent allocation as Split & settle.
 * Invalid membership rules cannot produce an estimate that looks actionable. */
export function estimateExpenseSplit(
  data: SplitRuleSnapshot,
  expense: SplitSource & Pick<GroupEntry, "payerId">,
): SplitBreakdown | null {
  if (expense.kind !== "expense" || !expense.payerId) return null;
  const shares = expenseRuleShares(data, expense);
  return shares
    ? { kind: "estimated", shares, ...(entryCustomSplit(expense) && { custom: true }) }
    : null;
}

/** Current shares (own split, else category rule) regardless of who paid. Shared-funds expenses create no
 * debt, but each member's consumption share (plan 036) uses the same weights. */
export function expenseRuleShares(
  data: SplitRuleSnapshot,
  expense: SplitSource,
): GroupShare[] | null {
  const amount = Math.abs(expense.amountCents);
  if (!Number.isSafeInteger(amount) || !amount) return null;
  const weights = validEntryWeights(data, expense);
  return weights ? allocate(amount, weights) : null;
}

/** Historical results must survive category rule changes and edits to the record. */
export function transactionSplitBreakdown(
  data: SplitRuleSnapshot,
  entry: GroupEntry,
): SplitBreakdown | null {
  if (entry.voidedAt) return null;
  const saved = savedSplit(entry);
  if (saved) {
    const { shares, customMethod } = saved.snapshot;
    return shares.length ? { kind: "saved", shares, ...(customMethod && { custom: true }) } : null;
  }
  return estimateExpenseSplit(data, entry);
}

/** The viewer's effective share of a month's expenses: the saved split when a
 * record has been settled, otherwise the rule-based estimate — so the Overview's
 * "Your share" matches what the Split workspace would allocate, even before a
 * formal calculation. Refunds reduce the share; income is never split. */
export function memberMonthlyShareCents(
  data: SplitRuleSnapshot,
  entries: GroupEntry[],
  month: string,
  memberId: string,
): number {
  let cents = 0;
  for (const entry of entries) {
    if (entry.voidedAt || entry.kind === "income" || !entry.occurredOn.startsWith(month)) continue;
    const breakdown = transactionSplitBreakdown(data, entry);
    const share = breakdown?.shares.find((s) => s.memberId === memberId)?.amountCents ?? 0;
    cents += (entry.kind === "refund" ? -1 : 1) * share;
  }
  return cents;
}

/** Sum a member's effective share across every month in a report window, so the
 * Trends "share" card stays correct for 6-month, 12-month and YTD spans. */
export function memberWindowShareCents(
  data: SplitRuleSnapshot,
  entries: GroupEntry[],
  months: string[],
  memberId: string,
): number {
  return months.reduce(
    (sum, month) => sum + memberMonthlyShareCents(data, entries, month, memberId),
    0,
  );
}

/** The workspace already calculates linked families together. Use those results
 * so a partial refund shows the same cent allocation as the review step. */
export function settlementRowBreakdown(
  data: SplitRuleSnapshot,
  entry: GroupEntry,
  family: GroupEntry[],
  projected?: SplitSnapshot,
): SplitBreakdown | null {
  const saved = savedSplit(entry);
  const previous = saved?.snapshot.shares;
  // Refunds reuse their expense's shares, so the expense alone decides validity.
  const expenses = family.filter((e) => e.kind === "expense");
  const sources = expenses.length ? expenses : family;
  if (projected && sources.every((e) => validEntryWeights(data, e))) {
    const unchanged =
      saved?.review === "current" &&
      previous?.length === projected.shares.length &&
      projected.shares.every((share) =>
        previous.some(
          (old) =>
            old.memberId === share.memberId &&
            old.amountCents === share.amountCents &&
            old.weight === share.weight,
        ),
      );
    return {
      kind: unchanged ? "saved" : "estimated",
      shares: projected.shares,
      ...(projected.customMethod && { custom: true }),
    };
  }
  if (previous)
    return {
      kind: "saved",
      shares: previous,
      ...(saved?.snapshot.customMethod && { custom: true }),
    };
  return projected ? null : estimateExpenseSplit(data, entry);
}
