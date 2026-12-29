import { and, asc, eq, isNotNull, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { accounts, bankConnections, users } from "@/db/schema";
import { captureToday } from "@/lib/ingest/today";
import { earliestStart, isValidStart, latestStart, pickAccounts, toChoice } from "./accounts";
import type { BankSyncConfig } from "./config";
import type { BankAccount, BankAccountOptions, BankConnection } from "./dto";
import { exchangePublicToken, getAccounts, removeItem } from "./plaid-api";
import { queueRevocations, revokeNow, type Transaction } from "./revocations";
import { decryptToken, encryptToken } from "./token-crypto";

/** A problem the person can act on; the route returns it with this status. */
export class BankSyncError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function listConnections(userId: string): Promise<BankConnection[]> {
  const db = getDb();
  const [connections, linked] = await Promise.all([
    db
      .select()
      .from(bankConnections)
      .where(eq(bankConnections.userId, userId))
      .orderBy(asc(bankConnections.createdAt)),
    db
      .select()
      .from(accounts)
      .where(and(eq(accounts.userId, userId), isNotNull(accounts.bankConnectionId)))
      .orderBy(asc(accounts.createdAt)),
  ]);
  return connections.map((row) => ({
    id: row.id,
    institutionName: row.institutionName,
    status: row.status as BankConnection["status"],
    startDate: row.startDate,
    lastSyncedAt: row.lastSyncedAt?.toISOString() ?? null,
    showsBalances: !!row.balancesAcceptedAt,
    accounts: linked
      .filter((account) => account.bankConnectionId === row.id)
      .map(({ id, name, mask, type, subtype, currentBalanceCents }) => ({
        id,
        name,
        mask,
        type: type as BankAccount["type"],
        subtype,
        balanceCents: row.balancesAcceptedAt ? currentBalanceCents : null,
      })),
  }));
}

/**
 * Turn a finished Plaid sign-in into a stored connection, still waiting for
 * accounts to be chosen. The token is saved before anything else is attempted,
 * because one we fail to store is access nobody can end. `balances` says that the note
 * they agreed to covered balances; an older version of the app shows one that did not.
 */
export async function startConnection(
  config: BankSyncConfig,
  userId: string,
  publicToken: string,
  balances = false,
): Promise<{ id: string }> {
  const { accessToken, itemId } = await exchangePublicToken(config.plaid, publicToken);
  const db = getDb();
  let id: string | undefined;
  try {
    const [created] = await db
      .insert(bankConnections)
      .values({
        userId,
        plaidItemId: itemId,
        institutionName: "Bank",
        ...encryptToken(accessToken, config.tokenKeys),
        status: "choosing",
        balancesAcceptedAt: balances ? new Date() : null,
        startDate: await captureToday(userId),
      })
      // A repeated request for the same sign-in finds the first one's row.
      .onConflictDoNothing({ target: bankConnections.plaidItemId })
      .returning({ id: bankConnections.id });
    id = created?.id ?? (await findByItem(userId, itemId));
  } catch (error) {
    await removeItem(config.plaid, accessToken).catch(() => {
      console.error("A bank connection could not be saved or revoked.");
    });
    throw error;
  }
  if (!id) throw new BankSyncError("This bank sign-in was already used.", 409);

  // Only a label, so a failure here must not lose the connection.
  const institutionName = await getAccounts(config.plaid, accessToken)
    .then((result) => result.institutionName)
    .catch(() => null);
  if (institutionName)
    await db.update(bankConnections).set({ institutionName }).where(eq(bankConnections.id, id));
  return { id };
}

export async function accountOptions(
  config: BankSyncConfig,
  userId: string,
  connectionId: string,
): Promise<BankAccountOptions> {
  const { offered, today, institutionName } = await loadChoosing(config, userId, connectionId);
  const connected = await connectedAccounts(getDb(), userId, institutionName);
  return {
    accounts: offered.map((account) => toChoice(account, connected)),
    today,
    earliest: earliestStart(today),
    latest: latestStart(today),
  };
}

/** Save the chosen accounts and start date, which completes the connection. */
export async function finishConnection(
  config: BankSyncConfig,
  userId: string,
  connectionId: string,
  input: { accountIds: unknown; startDate: unknown },
): Promise<void> {
  const { offered, today, institutionName } = await loadChoosing(config, userId, connectionId);
  const { startDate } = input;
  if (!isValidStart(startDate, today)) throw new BankSyncError("Choose a valid start date.", 400);

  await getDb().transaction(async (tx) => {
    // Same order as account deletion (person, then connection) to avoid deadlock.
    // This lock also makes two sign-ins finishing at once take turns, so the second
    // sees which accounts the first connected.
    await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for("no key update");
    const connected = await connectedAccounts(tx, userId, institutionName);
    const picked = pickAccounts(offered, input.accountIds, connected);
    if (!picked) throw new BankSyncError("Choose at least one account that can sync.", 400);

    const [updated] = await tx
      .update(bankConnections)
      .set({ status: "active", startDate, institutionName, updatedAt: new Date() })
      .where(
        and(
          eq(bankConnections.id, connectionId),
          eq(bankConnections.userId, userId),
          eq(bankConnections.status, "choosing"),
        ),
      )
      .returning({ id: bankConnections.id });
    if (!updated) throw alreadyFinished();

    for (const account of picked) {
      const link = {
        bankConnectionId: connectionId,
        plaidAccountId: account.account_id,
        updatedAt: new Date(),
      };
      // Reconnecting a bank gives every account a new Plaid id. Continue the
      // earlier account when it is plainly the same one, instead of a duplicate.
      const [earlier] = account.mask
        ? await tx
            .select({ id: accounts.id })
            .from(accounts)
            .where(
              and(
                eq(accounts.userId, userId),
                isNull(accounts.bankConnectionId),
                isNotNull(accounts.plaidAccountId),
                eq(accounts.institution, institutionName),
                eq(accounts.type, account.type),
                eq(accounts.name, account.name),
                eq(accounts.mask, account.mask),
              ),
            )
            .limit(1)
        : [];
      if (earlier)
        await tx
          .update(accounts)
          .set({ ...link, subtype: account.subtype })
          .where(eq(accounts.id, earlier.id));
      else
        await tx.insert(accounts).values({
          ...link,
          userId,
          name: account.name,
          type: account.type,
          subtype: account.subtype,
          mask: account.mask,
          institution: institutionName,
        });
    }
  });
}

/** Needs no feature flag or working Plaid: leaving must always be possible.
 *  Accounts and transactions stay. Repeating it is harmless. */
export async function disconnectBank(userId: string, connectionId: string): Promise<void> {
  const queued = await getDb().transaction((tx) => queueRevocations(tx, userId, connectionId));
  await revokeNow(queued);
}

/** The accounts this person already syncs at a bank. */
function connectedAccounts(
  db: Pick<Transaction, "select">,
  userId: string,
  institutionName: string,
) {
  return db
    .select({ name: accounts.name, type: accounts.type, mask: accounts.mask })
    .from(accounts)
    .where(
      and(
        eq(accounts.userId, userId),
        eq(accounts.institution, institutionName),
        isNotNull(accounts.bankConnectionId),
      ),
    );
}

/** This person's connection; anyone else's looks like it does not exist. */
export async function ownConnection(userId: string, connectionId: string) {
  const [row] = await getDb()
    .select()
    .from(bankConnections)
    .where(and(eq(bankConnections.id, connectionId), eq(bankConnections.userId, userId)));
  if (!row) throw new BankSyncError("Bank connection not found.", 404);
  return row;
}

async function loadChoosing(config: BankSyncConfig, userId: string, connectionId: string) {
  const row = await ownConnection(userId, connectionId);
  if (row.status !== "choosing") throw alreadyFinished();
  const [plaid, today] = await Promise.all([
    getAccounts(config.plaid, decryptToken(row, config.tokenKeys)),
    captureToday(userId),
  ]);
  return {
    offered: plaid.accounts,
    today,
    institutionName: plaid.institutionName ?? row.institutionName,
  };
}

async function findByItem(userId: string, itemId: string): Promise<string | undefined> {
  const [row] = await getDb()
    .select({ id: bankConnections.id })
    .from(bankConnections)
    .where(and(eq(bankConnections.userId, userId), eq(bankConnections.plaidItemId, itemId)));
  return row?.id;
}

function alreadyFinished() {
  return new BankSyncError("This bank is already set up.", 409);
}
