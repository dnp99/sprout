import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { bankTransactions } from "@/db/schema";
import { loadGroupCandidates } from "./candidates";
import type { BankGroupItem } from "./dto";
import { groupRecordFor } from "./match";

/**
 * What the bank reported and a group holds instead of Personal: moved there, or left out
 * in Check these. Accounts lists it, because the money did leave that account.
 *
 * Only `dismissed` is stored, so which group is worked out here, as Check these does.
 * One without a group record is not listed: the person left it out for another reason.
 */
export async function listGroupPurchases(userId: string): Promise<BankGroupItem[]> {
  return getDb().transaction(async (tx) => {
    const records = await tx
      .select({
        id: bankTransactions.id,
        accountId: bankTransactions.accountId,
        merchant: bankTransactions.merchant,
        amountCents: bankTransactions.amountCents,
        occurredOn: bankTransactions.occurredOn,
      })
      .from(bankTransactions)
      .where(and(eq(bankTransactions.userId, userId), eq(bankTransactions.state, "dismissed")));
    const candidates = await loadGroupCandidates(
      tx,
      userId,
      records.map((record) => record.occurredOn),
    );
    return records.flatMap((record) => {
      const groupName = groupRecordFor(record, candidates)?.groupName;
      return groupName ? [{ ...record, groupName }] : [];
    });
  });
}
