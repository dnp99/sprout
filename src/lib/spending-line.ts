import { expenseContributionCents } from "./transactions/reimbursement";
import type { Transaction } from "./types";

type SpendingLineRecord = Pick<
  Transaction,
  "occurredAt" | "amountCents" | "isIncome" | "kind" | "excludeFromBudget"
>;

/** Running spending total for each day of a month, counted like `monthTotals`.
 * It reports only what is recorded and never projects. The line stops at today,
 * or at the last record when one is dated later, so it always ends on the month's
 * spent figure. `todayIndex` is null outside the current month. */
export function spendingLine(
  records: SpendingLineRecord[],
  month: string,
  today: string,
): { totals: number[]; days: number; todayIndex: number | null } {
  const [year, m] = month.split("-").map(Number);
  const days = new Date(Date.UTC(year, m, 0)).getUTCDate();
  const daily = Array.from({ length: days }, () => 0);
  let last = 0;
  for (const row of records) {
    if (row.isIncome || row.excludeFromBudget || !row.occurredAt.startsWith(month)) continue;
    const day = Number(row.occurredAt.slice(8, 10));
    if (!(day >= 1 && day <= days)) continue;
    daily[day - 1] += expenseContributionCents(row);
    last = Math.max(last, day);
  }
  const currentMonth = today.slice(0, 7);
  const todayDay = month === currentMonth ? Number(today.slice(8, 10)) : null;
  const extent = month < currentMonth ? days : Math.max(last, todayDay ?? 0);
  let running = 0;
  return {
    totals: daily.slice(0, extent).map((cents) => (running += cents)),
    days,
    todayIndex: todayDay === null ? null : todayDay - 1,
  };
}
