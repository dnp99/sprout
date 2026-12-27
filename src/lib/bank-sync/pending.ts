import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { bankConnections, bankPending } from "@/db/schema";
import type { BankEntry } from "./convert";
import type { BankPendingItem } from "./dto";
import { batches } from "./ledger-rows";
import type { Transaction } from "./revocations";

/**
 * Purchases the bank has not posted yet. They are only ever shown, never put in the
 * ledger: the amount can still change and some never happen. So they need no
 * matching or review, and Plaid removes each one when it posts under a new id.
 */

/** Replace what one sync reported. `settled` are ids that are no longer pending. */
export async function savePending(
  tx: Transaction,
  connection: { id: string; startDate: string },
  pending: (BankEntry & { accountId: string })[],
  settled: string[],
) {
  const ids = [...pending.map((entry) => entry.plaidTransactionId), ...settled];
  for (const batch of batches(ids))
    await tx.delete(bankPending).where(inArray(bankPending.plaidTransactionId, batch));
  const rows = pending
    .filter((entry) => entry.occurredOn >= connection.startDate)
    .map(({ accountId, plaidTransactionId, merchant, amountCents, occurredOn }) => ({
      connectionId: connection.id,
      accountId,
      plaidTransactionId,
      merchant,
      amountCents,
      occurredOn,
    }));
  for (const batch of batches(rows)) await tx.insert(bankPending).values(batch);
}

/** Newest first. A bank waiting for a new sign-in is left out: what it called
 *  pending may have posted or vanished since. */
export async function listPending(userId: string): Promise<BankPendingItem[]> {
  return getDb()
    .select({
      id: bankPending.id,
      accountId: bankPending.accountId,
      merchant: bankPending.merchant,
      amountCents: bankPending.amountCents,
      occurredOn: bankPending.occurredOn,
    })
    .from(bankPending)
    .innerJoin(bankConnections, eq(bankConnections.id, bankPending.connectionId))
    .where(
      and(
        eq(bankConnections.userId, userId),
        inArray(bankConnections.status, ["active", "expiring"]),
      ),
    )
    .orderBy(desc(bankPending.occurredOn), bankPending.merchant, bankPending.id);
}
