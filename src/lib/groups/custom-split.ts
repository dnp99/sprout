import { allocate } from "./accounting";
import type { CustomSplit, CustomSplitMethod, GroupEntry } from "./dto";

/** Whole-number parts stay readable; larger ratios are approximated by percent. */
export const MAX_SHARE_PARTS = 1000;

export type CustomSplitIssue = "total" | "amountMismatch" | "formerMember" | "empty";

const sum = (split: CustomSplit) => split.values.reduce((n, v) => n + v.value, 0);

/** The one rulebook for a one-off split: the form explains and blocks with it,
 * the server rejects with it, and Split & settle refuses to apply with it.
 * Members who joined later aren't named, so they simply owe nothing. */
export function customSplitIssue(
  split: CustomSplit,
  amountCents: number,
  activeIds: string[],
): CustomSplitIssue | null {
  if (split.values.some((v) => v.value > 0 && !activeIds.includes(v.memberId)))
    return "formerMember";
  const total = sum(split);
  if (split.method === "amount" && total !== Math.abs(amountCents)) return "amountMismatch";
  if (total <= 0) return "empty";
  if (split.method === "percentage" && total !== 10000) return "total";
  return null;
}

/** All three methods are ratios, so the shared allocator handles the cents. */
export function customWeights(split: CustomSplit) {
  return split.values.map(({ memberId, value }) => ({ memberId, weight: value }));
}

export function sameCustomSplit(a?: CustomSplit | null, b?: CustomSplit | null): boolean {
  if (!a || !b) return !a && !b;
  return (
    a.method === b.method &&
    a.values.length === b.values.length &&
    a.values.every((v) => b.values.some((w) => v.memberId === w.memberId && v.value === w.value))
  );
}

/** Refunds follow their expense, so only an expense's own split ever counts. */
export function entryCustomSplit(entry: Pick<GroupEntry, "kind" | "customSplit">) {
  return entry.kind === "expense" ? (entry.customSplit ?? null) : null;
}

/** The split a record is calculated from: a refund looks to its expense. */
export function familyCustomSplit(entry: GroupEntry, entries: GroupEntry[]) {
  const expense = entry.refundOf ? entries.find((e) => e.id === entry.refundOf) : entry;
  return expense ? entryCustomSplit(expense) : null;
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

/** Express any member ratio in one method: the base for mode switches, quick
 * picks, starting from the category rule, and rebalancing a changed total. */
export function splitFromWeights(
  weights: { memberId: string; weight: number }[],
  method: CustomSplitMethod,
  amountCents: number,
): CustomSplit {
  const ratio = weights.some((w) => w.weight > 0)
    ? weights
    : weights.map((w) => ({ ...w, weight: 1 }));
  const portion = (total: number) =>
    (total > 0 ? allocate(total, ratio) : ratio.map((w) => ({ ...w, amountCents: 0 }))).map(
      (s) => ({ memberId: s.memberId, value: s.amountCents }),
    );
  if (method !== "shares")
    return { method, values: portion(method === "percentage" ? 10000 : Math.abs(amountCents)) };
  const reduce = (values: CustomSplit["values"]) => {
    const divisor = values.reduce((n, v) => gcd(n, v.value), 0);
    return values.map((v) => ({ ...v, value: v.value / divisor }));
  };
  const exact = reduce(ratio.map((w) => ({ memberId: w.memberId, value: w.weight })));
  // $12.01 / $28.00 has no small exact ratio; the nearest percent is the useful one.
  return {
    method,
    values: exact.some((v) => v.value > MAX_SHARE_PARTS) ? reduce(portion(100)) : exact,
  };
}

export function convertCustomSplit(
  split: CustomSplit,
  method: CustomSplitMethod,
  amountCents: number,
): CustomSplit {
  return splitFromWeights(customWeights(split), method, amountCents);
}

/** In a pair, one value decides the other, so the total can't drift while typing. */
export function setCustomValue(
  split: CustomSplit,
  memberId: string,
  value: number,
  amountCents: number,
): CustomSplit {
  const limit =
    split.method === "percentage"
      ? 10000
      : split.method === "shares"
        ? MAX_SHARE_PARTS
        : Math.abs(amountCents);
  const next = Math.min(Math.max(isFinite(value) ? Math.round(value) : 0, 0), limit);
  const paired = split.values.length === 2 && split.method !== "shares";
  return {
    ...split,
    values: split.values.map((v) =>
      v.memberId === memberId ? { ...v, value: next } : paired ? { ...v, value: limit - next } : v,
    ),
  };
}
