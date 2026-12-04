import { allocate } from "./accounting";
import type { GroupEntry, GroupShare, GroupSnapshot } from "./dto";
import {
  equalWeights,
  resolveWeights,
  savedSplit,
  snapshotSplitRules,
  validWeights,
} from "./split";

export type SplitBreakdown = { kind: "estimated" | "saved"; shares: GroupShare[] };
type SplitRuleSnapshot = Pick<
  GroupSnapshot,
  "members" | "categories" | "splitDefaults" | "categorySplits" | "categorySplitRules"
>;

/** Drafts use the same inherited weights and cent allocation as Split & settle.
 * Invalid membership rules cannot produce an estimate that looks actionable. */
export function estimateExpenseSplit(
  data: SplitRuleSnapshot,
  expense: Pick<GroupEntry, "kind" | "payerId" | "amountCents" | "categoryId">,
): SplitBreakdown | null {
  const amount = Math.abs(expense.amountCents);
  if (expense.kind !== "expense" || !expense.payerId || !Number.isSafeInteger(amount) || !amount)
    return null;

  const active = data.members.filter((member) => member.status === "active").map(({ id }) => id);
  const baseline =
    data.splitDefaults.method === "equal"
      ? equalWeights(data.members)
      : data.splitDefaults.participants;
  const weights = resolveWeights(
    expense.categoryId,
    data.categories,
    snapshotSplitRules(data),
    baseline,
  );
  if (!validWeights(baseline, active) || !validWeights(weights, active)) return null;

  return { kind: "estimated", shares: allocate(amount, weights) };
}

/** Historical results must survive category rule changes and edits to the record. */
export function transactionSplitBreakdown(
  data: SplitRuleSnapshot,
  entry: GroupEntry,
): SplitBreakdown | null {
  if (entry.voidedAt) return null;
  const saved = savedSplit(entry);
  if (saved) {
    const { shares } = saved.snapshot;
    return shares.length ? { kind: "saved", shares } : null;
  }
  return estimateExpenseSplit(data, entry);
}
