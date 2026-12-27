import { and, eq } from "drizzle-orm";
import { bankTransactions, transactionGroupLinks, transactions } from "@/db/schema";
import type { GroupTx } from "@/lib/groups/context";
import { GroupError } from "@/lib/groups/validation";

type Purchase = typeof transactions.$inferSelect;

/**
 * Take a purchase out of the caller's own Personal ledger because it is being
 * recorded in a group instead. Runs inside the group write's transaction, so a
 * failed save leaves Personal as it was. A purchase that is already gone fails
 * the whole save: the same one can never be moved twice.
 */
export async function takePurchase(tx: GroupTx, userId: string, id: string): Promise<Purchase> {
  const [found] = await tx
    .select({ purchase: transactions, linked: transactionGroupLinks.transactionId })
    .from(transactions)
    .leftJoin(transactionGroupLinks, eq(transactionGroupLinks.transactionId, transactions.id))
    .where(and(eq(transactions.id, id), eq(transactions.userId, userId)));
  if (!found) throw new GroupError("This purchase is no longer in Personal.", 404);
  const { purchase, linked } = found;
  if (linked || purchase.kind !== "expense" || purchase.amountCents >= 0)
    throw new GroupError("Only your own expenses can move to a group.");
  // The bank keeps reporting it. Dismissed records are never offered or added again.
  await tx
    .update(bankTransactions)
    .set({ state: "dismissed", updatedAt: new Date() })
    .where(and(eq(bankTransactions.transactionId, id), eq(bankTransactions.userId, userId)));
  await tx.delete(transactions).where(eq(transactions.id, id));
  return purchase;
}

/** Private details never reach the group, so they carry over to the person's own
 *  share. The schedule link keeps a bill that was already paid from showing as due. */
export async function keepPrivateDetails(tx: GroupTx, purchase: Purchase, copyId: string) {
  await tx
    .update(transactions)
    .set({
      note: purchase.note,
      businessId: purchase.businessId,
      excludeFromBudget: purchase.excludeFromBudget,
      recurringItemId: purchase.recurringItemId,
      roundupSweptAt: purchase.roundupSweptAt,
    })
    .where(eq(transactions.id, copyId));
}
