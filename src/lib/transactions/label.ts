import type { Transaction } from "@/lib/types";

/** Keep historical expense categories out of an income record's visible label. */
export function transactionLabel(
  row: Pick<Transaction, "isIncome" | "incomeSourceName" | "categoryName">,
  unassignedIncome: string,
) {
  return row.isIncome ? (row.incomeSourceName ?? unassignedIncome) : row.categoryName;
}
