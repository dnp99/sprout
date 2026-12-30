import type { SpendingRecord } from "./overview-insights";
import { expenseContributionCents } from "./transactions/reimbursement";
import {
  trendsRowKey,
  type TrendsGroupingContext,
  type TrendsMonthPoint,
  type TrendsPageModel,
  type TrendsRow,
} from "./trends-page";

/** What a usual month comes to; one month alone is not yet usual. An unfinished month would drag it down, and so
 * would months from before the person kept records at all. */
export function averageMonthCents(
  months: TrendsMonthPoint[],
  transactions: SpendingRecord[],
  unfinishedMonth: string | null,
): number | null {
  const first = transactions
    .reduce((date, row) => (row.occurredAt < date ? row.occurredAt : date), "9999")
    .slice(0, 7);
  const counted = months.filter(({ key }) => key >= first && key !== unfinishedMonth);
  return counted.length > 1
    ? Math.round(counted.reduce((total, { cents }) => total + cents, 0) / counted.length)
    : null;
}

export interface SpendingBar extends TrendsMonthPoint {
  /** Each layer's part of the bar, 0–1, in the order of the layers. */
  shares: number[];
  /** What each layer really came to, refunds included; adds up to the month. */
  layerCents: number[];
}

/**
 * Each month's spending in layers: the period's largest categories, in the ring's
 * order so both use the same colours, then everything else (a null key). A refund
 * larger than its category has no layer; the others share the month's real total,
 * so a bar is always as tall as the amount it stands for.
 */
export function spendingBars(
  page: TrendsPageModel,
  categoryRows: TrendsRow[],
  context: TrendsGroupingContext,
  max: number,
  /** A page filtered to one category layers its subcategories instead. */
  keyOf = (row: SpendingRecord) => trendsRowKey(row, "category", context),
): { layers: (string | null)[]; bars: SpendingBar[] } {
  const named = categoryRows
    .filter((row) => row.cents > 0)
    .slice(0, max)
    .map((row) => row.key);
  const slot = new Map(named.map((key, index) => [key, index]));
  const totals = new Map(
    (page.months ?? []).map(({ key }) => [key, new Map<string, number>()] as const),
  );
  for (const row of page.sideRows) {
    const month = totals.get(row.occurredAt.slice(0, 7));
    const key = keyOf(row);
    month?.set(key, (month.get(key) ?? 0) + expenseContributionCents(row));
  }
  const bars = (page.months ?? []).map((point) => {
    const cents = Array.from({ length: named.length + 1 }, () => 0);
    const layerCents = [...cents];
    for (const [key, amount] of totals.get(point.key)!) {
      const layer = slot.get(key) ?? named.length;
      cents[layer] += Math.max(0, amount);
      layerCents[layer] += amount;
    }
    const drawn = cents.reduce((total, amount) => total + amount, 0);
    return { ...point, layerCents, shares: cents.map((amount) => (drawn ? amount / drawn : 0)) };
  });
  const rest = bars.some(
    (bar) => bar.shares[named.length] > 0 || bar.layerCents[named.length] !== 0,
  );
  return { layers: rest ? [...named, null] : named, bars };
}
