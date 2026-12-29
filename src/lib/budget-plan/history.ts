import type { IncomeSource } from "../types";

/** Budget amounts by month. An amount counts from its month until the next change to the
 * same subject. Pure; the server saves with these rules and the client reads with them. */

export interface MonthAmount {
  /** YYYY-MM, or BUDGET_START. */
  month: string;
  amountCents: number;
}
export interface BudgetChange extends MonthAmount {
  /** A category id, an income source id, or LIMIT. */
  subject: string;
}
export const LIMIT = "limit";
/** Sorts before every real month: what the amount was before its first change. */
export const BUDGET_START = "0000-00";

/** Without changes the current amount has always applied: what it was before budgets were
 * kept by month was never recorded. */
export function amountIn(rows: readonly MonthAmount[], month: string, currentCents: number) {
  let latest: MonthAmount | undefined;
  for (const row of rows)
    if (row.month <= month && (!latest || row.month > latest.month)) latest = row;
  return latest?.amountCents ?? currentCents;
}

/** The changes after `cents` is chosen for `month`, oldest first, and the resulting current
 * amount. A later month with its own amount keeps it. Choosing what already applies
 * changes nothing, so renaming a category never pins its budget. */
export function withAmount(
  rows: readonly MonthAmount[],
  month: string,
  cents: number,
  currentCents: number,
): { rows: readonly MonthAmount[]; currentCents: number } {
  if (amountIn(rows, month, currentCents) === cents) return { rows, currentCents };
  const before = rows.length ? rows : [{ month: BUDGET_START, amountCents: currentCents }];
  const next = [...before.filter((row) => row.month !== month), { month, amountCents: cents }].sort(
    (a, b) => a.month.localeCompare(b.month),
  );
  return { rows: next, currentCents: next[next.length - 1].amountCents };
}

/** Two merged categories: each month has what both had planned for it. */
export function mergeAmounts(
  a: { rows: readonly MonthAmount[]; currentCents: number },
  b: { rows: readonly MonthAmount[]; currentCents: number },
): MonthAmount[] {
  const months = [...new Set([...a.rows, ...b.rows].map((row) => row.month))].sort();
  return months.map((month) => ({
    month,
    amountCents: amountIn(a.rows, month, a.currentCents) + amountIn(b.rows, month, b.currentCents),
  }));
}

export interface StandingBudget {
  poolCents: number;
  /** By category id. */
  budgets: Record<string, number>;
  incomeSources: IncomeSource[];
}

/** The Personal budget as it applies to one month. */
export function budgetForMonth(
  current: StandingBudget,
  changes: readonly BudgetChange[],
  month: string,
): StandingBudget {
  if (!changes.length) return current;
  const bySubject = new Map<string, BudgetChange[]>();
  for (const change of changes)
    bySubject.set(change.subject, [...(bySubject.get(change.subject) ?? []), change]);
  const at = (subject: string, cents: number) =>
    amountIn(bySubject.get(subject) ?? [], month, cents);
  return {
    poolCents: at(LIMIT, current.poolCents),
    budgets: Object.fromEntries(
      Object.entries(current.budgets).map(([id, cents]) => [id, at(id, cents)]),
    ),
    incomeSources: current.incomeSources.map((source) => ({
      ...source,
      expectedMonthlyCents: at(source.id, source.expectedMonthlyCents),
    })),
  };
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** The month a save is for, or null when it isn't one that can be budgeted. Installed apps
 * from before budgets had months send none, which means now. The server only knows UTC, so
 * a device may already be in the next month. */
export function requestedMonth(body: unknown, now = new Date()): string | null {
  const month = (body as { month?: unknown } | null)?.month;
  if (month === undefined) return now.toISOString().slice(0, 7);
  if (typeof month !== "string" || !/^[12]\d{3}-(0[1-9]|1[0-2])$/.test(month)) return null;
  return month <= new Date(now.getTime() + DAY_MS).toISOString().slice(0, 7) ? month : null;
}
