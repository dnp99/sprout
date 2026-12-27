import { and, eq, inArray, lt, lte, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { accounts, bankConnections, bankTokenRevocations } from "@/db/schema";
import { bankSyncConfig } from "./config";
import { PlaidError } from "./plaid";
import { removeItem } from "./plaid-api";
import { decryptToken } from "./token-crypto";

/**
 * Ending Plaid's access. A connection is deleted and its token queued in one
 * database transaction, and only then is Plaid called. Whatever fails afterwards,
 * the token is either revoked or still queued, never forgotten while it works.
 */

export type Transaction = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

const BATCH = 10;

/** Delete a person's connections (or just one) and queue their tokens. */
export async function queueRevocations(
  tx: Transaction,
  userId: string,
  connectionId?: string,
): Promise<string[]> {
  // The accounts stay for their history, but a balance is of no use without the bank.
  // Afterwards they can no longer be found by connection.
  await tx
    .update(accounts)
    .set({ currentBalanceCents: null })
    .where(
      and(
        eq(accounts.userId, userId),
        connectionId ? eq(accounts.bankConnectionId, connectionId) : undefined,
      ),
    );
  const removed = await tx
    .delete(bankConnections)
    .where(
      and(
        eq(bankConnections.userId, userId),
        connectionId ? eq(bankConnections.id, connectionId) : undefined,
      ),
    )
    .returning({
      accessTokenEncrypted: bankConnections.accessTokenEncrypted,
      keyVersion: bankConnections.keyVersion,
    });
  if (!removed.length) return [];
  const queued = await tx
    .insert(bankTokenRevocations)
    .values(removed)
    .returning({ id: bankTokenRevocations.id });
  return queued.map((row) => row.id);
}

/**
 * Revoke queued tokens that are due. Claiming moves each row's next attempt
 * forward first (5 minutes, doubling up to a day), so overlapping runs do not
 * repeat each other and a crash only delays a retry.
 */
export async function processRevocations(ids?: string[]): Promise<{
  revoked: number;
  failed: number;
}> {
  const config = bankSyncConfig();
  if (!config || ids?.length === 0) return { revoked: 0, failed: 0 };
  const db = getDb();
  const due = db
    .select({ id: bankTokenRevocations.id })
    .from(bankTokenRevocations)
    .where(
      and(
        lte(bankTokenRevocations.availableAt, sql`now()`),
        ids ? inArray(bankTokenRevocations.id, ids) : undefined,
      ),
    )
    .orderBy(bankTokenRevocations.availableAt)
    .limit(BATCH)
    .for("update", { skipLocked: true });
  const claimed = await db
    .update(bankTokenRevocations)
    .set({
      attempts: sql`${bankTokenRevocations.attempts} + 1`,
      availableAt: sql`now() + least(interval '1 day', interval '5 minutes' * power(2, least(${bankTokenRevocations.attempts}, 10)))`,
    })
    .where(inArray(bankTokenRevocations.id, due))
    .returning();

  const results = await Promise.all(
    claimed.map(async (row) => {
      try {
        await removeItem(config.plaid, decryptToken(row, config.tokenKeys));
      } catch (error) {
        // Already gone at Plaid is the outcome we want. INVALID_ACCESS_TOKEN is
        // not treated the same: it also means the wrong Plaid environment is set.
        if (!(error instanceof PlaidError && error.code === "ITEM_NOT_FOUND")) {
          console.error(
            "Bank access could not be revoked; it will be retried.",
            error instanceof PlaidError ? `${error.code} ${error.requestId ?? ""}` : "",
          );
          return false;
        }
      }
      await db.delete(bankTokenRevocations).where(eq(bankTokenRevocations.id, row.id));
      return true;
    }),
  );
  const revoked = results.filter(Boolean).length;
  return { revoked, failed: results.length - revoked };
}

/** Try straight away for someone who is waiting. Failure is not their problem:
 *  the row is already queued and the scheduled job retries it. */
export async function revokeNow(ids: string[]): Promise<void> {
  try {
    await processRevocations(ids);
  } catch {
    console.error("Bank access revocation was left for the scheduled job.");
  }
}

/** Sign-ins abandoned before choosing accounts would otherwise keep their access
 *  (and, on a paid plan, their cost) indefinitely. */
export async function expireUnfinishedConnections(): Promise<number> {
  const db = getDb();
  const stale = await db
    .select({ id: bankConnections.id, userId: bankConnections.userId })
    .from(bankConnections)
    .where(
      and(
        eq(bankConnections.status, "choosing"),
        lt(bankConnections.createdAt, sql`now() - interval '1 day'`),
      ),
    );
  for (const row of stale) {
    await db.transaction((tx) => queueRevocations(tx, row.userId, row.id));
  }
  return stale.length;
}
