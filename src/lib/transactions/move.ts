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
