import type { Transaction } from "@/lib/types";

/** Which Personal rows can become a group expense. A group share already belongs
 *  to a group, and money in or between accounts isn't a purchase. The server
 *  checks again in `takePurchases()`. */
export function canMoveToGroup(
  txn: Pick<Transaction, "amountCents" | "kind" | "isIncome" | "groupLink">,
): boolean {
  const kind = txn.kind ?? (txn.isIncome ? "income" : "expense");
  return kind === "expense" && txn.amountCents < 0 && !txn.groupLink;
}

/** Why nothing in a selection can move, or undefined when something can (or nothing
 *  is selected). "inGroup" only when it explains every row. */
export function moveBlock(
  rows: Parameters<typeof canMoveToGroup>[0][],
): "inGroup" | "onlyExpenses" | undefined {
  if (!rows.length || rows.some(canMoveToGroup)) return undefined;
  return rows.every((row) => row.groupLink) ? "inGroup" : "onlyExpenses";
}
