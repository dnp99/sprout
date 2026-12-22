import type { Transaction } from "@/lib/types";
import { monthKeyOf } from "@/lib/trends";
import { isReimbursement } from "@/lib/transactions/reimbursement";

export const NO_BUSINESS = "__no_business__";
/** A business is an independent label; missing legacy assignments are unassigned. */
export function matchesBusiness(transaction: Pick<Transaction, "businessId">, businessId?: string) {
  return (
    !businessId ||
    businessId === "all" ||
    (businessId === NO_BUSINESS ? !transaction.businessId : transaction.businessId === businessId)
  );
}
export interface BusinessActivity {
  incomeCents: number;
  expenseCents: number;
  netCents: number;
}
/** Cash activity follows filters; reimbursements reduce expenses rather than becoming earned income. */
export function businessActivity(rows: Transaction[]): BusinessActivity {
  let incomeCents = 0,
    expenseCents = 0;
  for (const row of rows) {
    if (row.excludeFromBudget) continue;
    if (isReimbursement(row)) expenseCents -= row.amountCents;
    else if (row.isIncome) incomeCents += row.amountCents;
    else expenseCents -= row.amountCents;
  }
  return { incomeCents, expenseCents, netCents: incomeCents - expenseCents };
}

/** Each business's totals for one month (YYYY-MM). A business is left out when
 * nothing that month counts toward its totals. */
export function businessMonthActivity(
  transactions: readonly Transaction[],
  month: string,
): Map<string, BusinessActivity> {
  const rows = new Map<string, Transaction[]>();
  for (const row of transactions) {
    if (!row.businessId || row.excludeFromBudget || monthKeyOf(row.occurredAt) !== month) continue;
    const list = rows.get(row.businessId);
    if (list) list.push(row);
    else rows.set(row.businessId, [row]);
  }
  return new Map([...rows].map(([id, list]) => [id, businessActivity(list)]));
}
