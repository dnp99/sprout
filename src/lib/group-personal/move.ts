import { and, eq, inArray } from "drizzle-orm";
import { bankTransactions, transactionGroupLinks, transactions } from "@/db/schema";
import type { GroupTx } from "@/lib/groups/context";
import { GroupError } from "@/lib/groups/validation";

type Purchase = typeof transactions.$inferSelect;

/**
 * Take purchases out of the caller's own Personal ledger because they are being
 * recorded in a group instead. Runs inside the group write's transaction, so a
 * failed save leaves Personal as it was. A purchase that is already gone fails
 * the whole save: the same one can never be moved twice. Returned in the order asked.
 */
export async function takePurchases(
  tx: GroupTx,
  userId: string,
  ids: string[],
): Promise<Purchase[]> {
  const rows = await tx
    .select({ purchase: transactions, linked: transactionGroupLinks.transactionId })
    .from(transactions)
    .leftJoin(transactionGroupLinks, eq(transactionGroupLinks.transactionId, transactions.id))
    .where(and(inArray(transactions.id, ids), eq(transactions.userId, userId)));
  const found = new Map(rows.map((row) => [row.purchase.id, row]));
  const purchases = ids.map((id) => {
    const row = found.get(id);
    if (!row)
      throw new GroupError(
        ids.length > 1
          ? "Some of these purchases are no longer in Personal. Nothing was moved."
          : "This purchase is no longer in Personal.",
        404,
      );
    if (row.linked || row.purchase.kind !== "expense" || row.purchase.amountCents >= 0)
      throw new GroupError("Only your own expenses can move to a group.");
    return row.purchase;
  });
  // The bank keeps reporting them. Dismissed records are never offered or added again.
  await tx
    .update(bankTransactions)
    .set({ state: "dismissed", updatedAt: new Date() })
    .where(and(inArray(bankTransactions.transactionId, ids), eq(bankTransactions.userId, userId)));
  await tx.delete(transactions).where(inArray(transactions.id, ids));
  return purchases;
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
