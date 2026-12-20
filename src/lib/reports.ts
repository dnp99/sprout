import { DEFAULT_LOCALE, type AppLocale } from "./locale";
import { expenseContributionCents } from "./transactions/reimbursement";
import type { Transaction } from "./types";
import { monthKeyOf, shiftMonthKey, type MonthSpend } from "./trends";

/** Period-aggregate "Trends & reports" analytics, computed from the loaded
 *  transaction set. Where {@link ./trends} is single-month, this rolls up a whole
 *  window (this month / last 6 / last 12 / year-to-date). Pure + testable.
 *  Internal moves (`excludeFromBudget`) are excluded so totals match the budget
 *  math; cents are positive magnitudes. */

export type TrendPeriod = "month" | "6m" | "12m" | "ytd";

/** `n` month keys ending at (and including) `anchorKey`, oldest first. */
function keysEndingAt(anchorKey: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => shiftMonthKey(anchorKey, -(n - 1 - i)));
}

/** The month keys covered by a period, anchored at `anchorKey`. YTD spans
 *  January of the anchor's year through the anchor month. */
export function periodMonthKeys(period: TrendPeriod, anchorKey: string): string[] {
  switch (period) {
    case "month":
      return [anchorKey];
    case "6m":
      return keysEndingAt(anchorKey, 6);
    case "12m":
      return keysEndingAt(anchorKey, 12);
    case "ytd": {
      const month = Number(anchorKey.split("-")[1]) || 1;
      return keysEndingAt(anchorKey, month);
    }
  }
}

/** Summary counts and transaction drill-downs share the same report window. */
export function reportTransactionsForMonths(transactions: Transaction[], months: Iterable<string>) {
  const keys = new Set(months);
  return transactions.filter(
    (row) => !row.excludeFromBudget && keys.has(monthKeyOf(row.occurredAt)),
  );
}

/** Bucket spend/income by month for an explicit set of month keys (oldest
 *  first). Unlike {@link monthlyTrend} this accepts arbitrary key windows (e.g.
 *  a YTD span), not just a trailing count. */
export function monthlySpendForKeys(
  transactions: Transaction[],
  keys: string[],
  locale: AppLocale = DEFAULT_LOCALE,
): MonthSpend[] {
  const byKey = new Map<string, MonthSpend>();
  const buckets = keys.map((key) => {
    const [y, m] = key.split("-").map(Number);
    const bucket: MonthSpend = {
      key,
      label: new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(locale, {
        month: "short",
        timeZone: "UTC",
      }),
      spentCents: 0,
      incomeCents: 0,
    };
    byKey.set(key, bucket);
    return bucket;
  });
  for (const t of transactions) {
    if (t.excludeFromBudget) continue;
    const bucket = byKey.get(monthKeyOf(t.occurredAt));
    if (!bucket) continue;
    if (t.isIncome) bucket.incomeCents += t.amountCents;
    else bucket.spentCents += expenseContributionCents(t);
  }
  return buckets;
}

const MONTH_SHORT = (key: string, locale: AppLocale) => {
  const [y, m] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(locale, {
    month: "short",
    timeZone: "UTC",
  });
};

/** "Jul 2026" for a single month, "Feb–Jul 2026" / "Nov 2025 – Feb 2026" for a span. */
export function rangeLabel(keys: string[], locale: AppLocale): string {
  if (keys.length === 0) return "";
  const first = keys[0];
  const last = keys[keys.length - 1];
  const [fy] = first.split("-").map(Number);
  const [ly] = last.split("-").map(Number);
  if (keys.length === 1) return `${MONTH_SHORT(first, locale)} ${fy}`;
  if (fy === ly) return `${MONTH_SHORT(first, locale)}–${MONTH_SHORT(last, locale)} ${ly}`;
  return `${MONTH_SHORT(first, locale)} ${fy} – ${MONTH_SHORT(last, locale)} ${ly}`;
}
