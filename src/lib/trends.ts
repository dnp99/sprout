import { ledgerNow, localCalendarDate, shiftCalendarDate } from "./calendar";
import { formatMoney } from "./format";
import { expenseContributionCents, isReimbursement } from "./transactions/reimbursement";
import type { TopMover, Transaction, TrendPoint } from "./types";

/** Client-side spending analytics for the Trends page, computed from the loaded
 *  transaction set. Internal moves (transfers, card/loan payments) are excluded
 *  so the numbers match the server's budget math. All cents are positive
 *  magnitudes (spend/income), not signed. */

export interface MonthSpend {
  /** "2026-06" — stable sort/lookup key. */
  key: string;
  /** "Jun" — short month label. */
  label: string;
  spentCents: number;
  incomeCents: number;
}

export interface CategorySpend {
  name: string;
  emoji: string;
  cents: number;
}

// Bucket by UTC so the client matches how occurredAt is stored (UTC) and how
// the server buckets months — otherwise a boundary transaction (e.g. midnight
// on the 1st) lands in different months on each side and the totals disagree.
function monthKey(d: Date): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function counts(t: Transaction): boolean {
  return !t.excludeFromBudget;
}

/** Aggregate the last `months` calendar months (ending at `now`'s month) into
 *  spend/income buckets. Always returns exactly `months` entries, oldest first,
 *  with zeros for months that have no activity. */
export function monthlyTrend(
  transactions: Transaction[],
  now = ledgerNow(),
  months = 6,
): MonthSpend[] {
  const buckets: MonthSpend[] = [];
  const byKey = new Map<string, MonthSpend>();
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const bucket: MonthSpend = {
      key: monthKey(d),
      label: d.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }),
      spentCents: 0,
      incomeCents: 0,
    };
    buckets.push(bucket);
    byKey.set(bucket.key, bucket);
  }

  for (const t of transactions) {
    if (!counts(t)) continue;
    const bucket = byKey.get(monthKey(new Date(t.occurredAt)));
    if (!bucket) continue;
    if (t.isIncome) bucket.incomeCents += t.amountCents;
    else bucket.spentCents += expenseContributionCents(t);
  }

  return buckets;
}

/** The month to show by default: the most recent one with spending (so an empty
 *  trailing month doesn't render a blank page), else the last bucket. */
export function defaultTrendKey(months: MonthSpend[]): string {
  for (let i = months.length - 1; i >= 0; i--) {
    if (months[i].spentCents > 0) return months[i].key;
  }
  return months[months.length - 1]?.key ?? "";
}

/** The effective selected month: the stored selection if it's still in range,
 *  otherwise the default. Keeps the chart and the header pill in agreement. */
export function activeTrendKey(months: MonthSpend[], selectedKey: string): string {
  return months.some((m) => m.key === selectedKey) ? selectedKey : defaultTrendKey(months);
}

/** "2026-06" → "June 2026" for headers/pills. */
export function monthKeyLabel(key: string): string {
  const [year, month] = key.split("-").map(Number);
  if (!year || !month) return "";
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** The month key ("2026-06") a transaction occurred in. */
export function monthKeyOf(occurredAt: string): string {
  return monthKey(new Date(occurredAt));
}

/** The most recent month that has any transaction, or the current month if the
 *  set is empty. Used as the default "view month". */
export function latestMonthKey(transactions: Transaction[]): string {
  let max = "";
  for (const t of transactions) {
    const k = monthKey(new Date(t.occurredAt));
    if (k > max) max = k;
  }
  return max || currentMonthKey();
}

/** Today's month key ("YYYY-MM") — the latest month the UI lets you view (no
 *  navigating into future months). */
export function currentMonthKey(): string {
  return monthKey(ledgerNow());
}

/** Step a month key by `delta` months (handles year rollover). */
export function shiftMonthKey(key: string, delta: number): string {
  const [year, month] = key.split("-").map(Number);
  return monthKey(new Date(Date.UTC(year, month - 1 + delta, 1)));
}

/** The effective view month: the stored selection, else the latest month with
 *  data. Keeps the selector and every month-scoped view in agreement. */
export function resolveViewMonth(viewMonthKey: string, transactions: Transaction[]): string {
  return viewMonthKey || latestMonthKey(transactions);
}

/** Spend + income totals, excluding internal moves. Omitting the month totals
 * an already-filtered search result without adding a hidden date restriction. */
export function monthTotals(
  transactions: Transaction[],
  monthKeyValue?: string,
): { spentCents: number; incomeCents: number } {
  let spentCents = 0;
  let incomeCents = 0;
  for (const t of transactions) {
    if (t.excludeFromBudget) continue;
    if (monthKeyValue && monthKey(new Date(t.occurredAt)) !== monthKeyValue) continue;
    if (t.isIncome) incomeCents += t.amountCents;
    else spentCents += expenseContributionCents(t);
  }
  return { spentCents, incomeCents };
}

export interface MerchantSpend {
  name: string;
  emoji: string;
  /** Total spent at this merchant within the window. */
  cents: number;
  /** Number of visits (transactions) within the window. */
  count: number;
  /** Days between the first and last visit in the window. */
  spanDays: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;
/** Rolling window we look back over for a spending habit. */
const HABIT_WINDOW_DAYS = 30;
/** A merchant is a "habit" only once you've been this many times… */
const HABIT_MIN_VISITS = 3;
/** …and those visits stretch across at least this many days (the user's
 *  "at least 2 weeks" rule) — so a single weekend cluster doesn't count. */
const HABIT_MIN_SPAN_DAYS = 14;

interface MerchantAccum {
  name: string;
  emoji: string;
  cents: number;
  count: number;
  firstMs: number;
  lastMs: number;
}

/** Merchants you've visited *frequently and repeatedly* in the last
 *  {@link HABIT_WINDOW_DAYS} days — the "you go to X a lot" nudge. Ranked by
 *  visit count (not spend), and a merchant only qualifies once it clears
 *  {@link HABIT_MIN_VISITS} visits spanning {@link HABIT_MIN_SPAN_DAYS}+ days,
 *  so an occasional splurge is filtered out but a daily-coffee / weekly-takeout
 *  habit surfaces. Today and the preceding 29 ledger dates make up the
 *  window; stale and future-dated activity must not appear as recent habits.
 *  Pass `now` explicitly for deterministic tests. Internal moves + income excluded. */
export function topRecurringMerchants(
  transactions: Transaction[],
  limit = 5,
  now = new Date(),
): MerchantSpend[] {
  const spend = transactions.filter(
    (t) => !t.excludeFromBudget && !t.isIncome && !isReimbursement(t),
  );
  if (spend.length === 0) return [];

  // Use ledger dates rather than elapsed hours so DST and date-only Group
  // entries share the same inclusive 30-day window as Personal entries.
  const today = localCalendarDate(now);
  const windowStart = shiftCalendarDate(today, -(HABIT_WINDOW_DAYS - 1));

  const byName = new Map<string, MerchantAccum>();
  for (const t of spend) {
    const ms = new Date(t.occurredAt).getTime();
    const date = t.occurredAt.slice(0, 10);
    if (!isFinite(ms) || date < windowStart || date > today) continue;
    const existing = byName.get(t.merchant);
    if (existing) {
      existing.cents += expenseContributionCents(t);
      existing.count += 1;
      existing.firstMs = Math.min(existing.firstMs, ms);
      existing.lastMs = Math.max(existing.lastMs, ms);
    } else {
      byName.set(t.merchant, {
        name: t.merchant,
        emoji: t.emoji,
        cents: expenseContributionCents(t),
        count: 1,
        firstMs: ms,
        lastMs: ms,
      });
    }
  }

  return (
    [...byName.values()]
      .map((m) => ({
        name: m.name,
        emoji: m.emoji,
        cents: m.cents,
        count: m.count,
        spanDays: Math.round((m.lastMs - m.firstMs) / DAY_MS),
      }))
      .filter((m) => m.count >= HABIT_MIN_VISITS && m.spanDays >= HABIT_MIN_SPAN_DAYS)
      // Most-frequent first; ties broken by higher spend.
      .sort((a, b) => b.count - a.count || b.cents - a.cents)
      .slice(0, limit)
  );
}

/** Per-category expense spend for one month, keyed by `categoryId` (null for
 *  uncategorized). Internal moves and income excluded. */
export function categorySpentForMonth(
  transactions: Transaction[],
  monthKeyValue: string,
): Map<string | null, number> {
  const map = new Map<string | null, number>();
  for (const t of transactions) {
    if (t.excludeFromBudget || t.isIncome) continue;
    if (monthKey(new Date(t.occurredAt)) !== monthKeyValue) continue;
    map.set(t.categoryId, (map.get(t.categoryId) ?? 0) + expenseContributionCents(t));
  }
  return map;
}

/** Bar heights as a % of the tallest month's spend; the selected month is
 *  flagged `current`. A month with any spend gets a small floor so its bar is
 *  visible. */
export function toTrendPoints(months: MonthSpend[], selectedKey: string): TrendPoint[] {
  const max = Math.max(1, ...months.map((m) => m.spentCents));
  return months.map((m) => ({
    label: m.label,
    heightPercent: m.spentCents > 0 ? Math.max(4, Math.round((m.spentCents / max) * 100)) : 0,
    current: m.key === selectedKey,
  }));
}

/** Hover labels for the trend bar chart — one "Jun · $1,234.56" per month. */
export function trendTooltips(months: MonthSpend[]): string[] {
  return months.map((m) => `${m.label} · ${formatMoney(m.spentCents)}`);
}

/** Everything the spending-trend chart needs, assembled from monthly buckets. */
export interface SpendingTrend {
  points: TrendPoint[];
  /** One "Jun · $1,234.56" hover/aria label per bar. */
  tooltips: string[];
  /** Dashed budget-line position (0–100 from the bottom); null with no budget. */
  budgetPercent: number | null;
  /** Paced full-month estimate for the in-progress current month; else null. */
  projectedCents: number | null;
  /** Header delta: projected-vs-previous while the month is in progress (so a
   *  half-elapsed month isn't compared against full ones), else actual-vs-
   *  previous. Null without a usable baseline. */
  changePct: number | null;
  /** Label of the comparison (previous) month, e.g. "Jun". */
  previousLabel?: string;
}

/** Assemble the spending-trend chart model: bar heights, a budget reference
 *  line, and an *honest* current-month projection. The live calendar month is
 *  only partially elapsed, so comparing its running total against full months
 *  flatters it early; instead we pace it to a full-month estimate and compare
 *  that. Pure — `now` is injectable for tests. */
export function buildSpendingTrend(
  months: MonthSpend[],
  { budgetCents = 0, now = ledgerNow() }: { budgetCents?: number; now?: Date } = {},
): SpendingTrend {
  const current = months[months.length - 1];
  const previous = months.length > 1 ? months[months.length - 2] : undefined;

  // Partial only when the last bucket is the live calendar month and time is
  // still left in it — then pace: spent-so-far × (daysInMonth / dayElapsed).
  const isPartial = !!current && current.key === monthKey(now);
  const dayOfMonth = now.getUTCDate();
  const daysInMonth = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0),
  ).getUTCDate();
  const projectedCents =
    isPartial && dayOfMonth > 0 && dayOfMonth < daysInMonth
      ? Math.round((current.spentCents * daysInMonth) / dayOfMonth)
      : null;

  // Scale spans the tallest of any month's spend, the budget line, and the
  // projection, so none of the three clip at the top of the chart.
  const max = Math.max(1, ...months.map((m) => m.spentCents), budgetCents, projectedCents ?? 0);
  const pct = (cents: number) => Math.round((cents / max) * 100);

  const points: TrendPoint[] = months.map((m) => {
    const isCurrent = m.key === current?.key;
    return {
      label: m.label,
      heightPercent: m.spentCents > 0 ? Math.max(4, pct(m.spentCents)) : 0,
      current: isCurrent,
      over: budgetCents > 0 && m.spentCents > budgetCents,
      projectedPercent:
        isCurrent && projectedCents !== null ? Math.max(4, pct(projectedCents)) : undefined,
    };
  });

  const currentForCompare = projectedCents ?? current?.spentCents ?? 0;
  return {
    points,
    tooltips: trendTooltips(months),
    budgetPercent: budgetCents > 0 ? pct(budgetCents) : null,
    projectedCents,
    changePct: previous ? spendChangePercent(currentForCompare, previous.spentCents) : null,
    previousLabel: previous?.label,
  };
}

/** Percent change of `current` vs `previous` spend, rounded. Null when there's
 *  no previous month or it was zero (no meaningful baseline). */
export function spendChangePercent(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

/** Expense totals per category for one month, largest first. */
export function categoryBreakdown(
  transactions: Transaction[],
  monthKeyValue: string,
): CategorySpend[] {
  const byName = new Map<string, CategorySpend>();
  for (const t of transactions) {
    if (!counts(t) || t.isIncome) continue;
    if (monthKey(new Date(t.occurredAt)) !== monthKeyValue) continue;
    const existing = byName.get(t.categoryName);
    if (existing) existing.cents += expenseContributionCents(t);
    else
      byName.set(t.categoryName, {
        name: t.categoryName,
        emoji: t.emoji,
        cents: expenseContributionCents(t),
      });
  }
  return [...byName.values()].sort((a, b) => b.cents - a.cents);
}

/** Biggest per-category spend changes between two months, largest absolute
 *  delta first, capped at `limit`. Positive delta = spent more this month. */
export function topMovers(
  transactions: Transaction[],
  monthKeyValue: string,
  previousKey: string,
  limit = 3,
): TopMover[] {
  const cur = new Map(categoryBreakdown(transactions, monthKeyValue).map((c) => [c.name, c]));
  const prev = new Map(categoryBreakdown(transactions, previousKey).map((c) => [c.name, c.cents]));
  const names = new Set<string>([...cur.keys(), ...prev.keys()]);

  const movers: TopMover[] = [];
  for (const name of names) {
    const deltaCents = (cur.get(name)?.cents ?? 0) - (prev.get(name) ?? 0);
    if (deltaCents === 0) continue;
    movers.push({ name, emoji: cur.get(name)?.emoji ?? "🧾", deltaCents });
  }
  return movers.sort((a, b) => Math.abs(b.deltaCents) - Math.abs(a.deltaCents)).slice(0, limit);
}
