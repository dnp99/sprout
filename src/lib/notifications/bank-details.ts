import { and, eq, gte, sql } from "drizzle-orm";
import type { getDb } from "@/db";
import { bankTransactions } from "@/db/schema";
import type { Transaction } from "@/lib/bank-sync/revocations";

export interface BankNotificationDetails {
  /** Added to Personal. */
  added: number;
  /** Waiting for the person to say whether Sprout already has them. */
  review: number;
}

/** One sync: the time it stamped on its records, and the first day that counts as
 *  news. Kept in the job's dedupe key, so the outbox holds no financial details. */
export interface BankSyncEvent {
  at: Date;
  since: string;
}
export const bankEventKey = ({ at, since }: BankSyncEvent) => `bank:${at.toISOString()}|${since}`;
export function parseBankEventKey(key: string): BankSyncEvent | null {
  const match = /^bank:([^|]+)\|(\d{4}-\d{2}-\d{2})$/.exec(key);
  const at = match && new Date(match[1]);
  return at && !isNaN(at.getTime()) ? { at, since: match[2] } : null;
}

/** What a sync brought that is still there. Null when nothing is worth an alert:
 *  purchases matched to ones already entered are not news. */
export async function readBankNews(
  db: ReturnType<typeof getDb> | Transaction,
  userId: string,
  { at, since }: BankSyncEvent,
): Promise<BankNotificationDetails | null> {
  const [news] = await db
    .select({
      added: sql<number>`count(*) filter (where ${bankTransactions.state} = 'linked' and ${bankTransactions.createdLedgerRow} and ${bankTransactions.transactionId} is not null)::int`,
      review: sql<number>`count(*) filter (where ${bankTransactions.state} = 'review')::int`,
    })
    .from(bankTransactions)
    .where(
      and(
        eq(bankTransactions.userId, userId),
        eq(bankTransactions.createdAt, at),
        gte(bankTransactions.occurredOn, since),
      ),
    );
  return news.added || news.review ? news : null;
}
