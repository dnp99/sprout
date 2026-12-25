// @vitest-environment node
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeDb, getDb } from "@/db";
import {
  accounts,
  bankConnections,
  bankTokenRevocations,
  bankTransactions,
  transactions,
  users,
} from "@/db/schema";

const url = process.env.GROUP_TEST_DATABASE_URL;

/** The deletion rules bank sync relies on (docs/bank-sync.md). */
describe.skipIf(!url)("bank sync tables in isolated PostgreSQL", () => {
  beforeAll(async () => {
    if (!url || !/^\/sprout_groups_test_\d+$/.test(new URL(url).pathname))
      throw Error("Refusing non-test database");
    await closeDb();
    process.env.DATABASE_URL = url;
  });
  afterAll(closeDb);

  async function syncedPurchase() {
    const db = getDb();
    const [user] = await db
      .insert(users)
      .values({ email: `${randomUUID()}@example.test`, name: "Alex" })
      .returning();
    const [connection] = await db
      .insert(bankConnections)
      .values({
        userId: user.id,
        plaidItemId: randomUUID(),
        institutionName: "Example Bank",
        accessTokenEncrypted: "ciphertext",
        keyVersion: 1,
        startDate: "2026-12-01",
      })
      .returning();
    const [account] = await db
      .insert(accounts)
      .values({
        userId: user.id,
        name: "Chequing",
        bankConnectionId: connection.id,
        plaidAccountId: randomUUID(),
      })
      .returning();
    const [ledger] = await db
      .insert(transactions)
      .values({ userId: user.id, accountId: account.id, merchant: "Market", amountCents: -4210 })
      .returning();
    const [bank] = await db
      .insert(bankTransactions)
      .values({
        userId: user.id,
        accountId: account.id,
        plaidTransactionId: randomUUID(),
        merchant: "MARKET 042",
        amountCents: -4210,
        occurredOn: "2026-12-07",
        transactionId: ledger.id,
        createdLedgerRow: true,
        state: "linked",
      })
      .returning();
    return { user, connection, account, ledger, bank };
  }
  const bankRow = async (id: string) =>
    (await getDb().select().from(bankTransactions).where(eq(bankTransactions.id, id)))[0];

  it("remembers a purchase after its ledger row is deleted", async () => {
    const { ledger, bank } = await syncedPurchase();
    await getDb().delete(transactions).where(eq(transactions.id, ledger.id));
    expect(await bankRow(bank.id)).toMatchObject({ transactionId: null, state: "linked" });
  });

  it("keeps the account and its history when a connection is removed", async () => {
    const { connection, account, ledger, bank } = await syncedPurchase();
    const db = getDb();
    await db.delete(bankConnections).where(eq(bankConnections.id, connection.id));
    const [kept] = await db.select().from(accounts).where(eq(accounts.id, account.id));
    expect(kept.bankConnectionId).toBeNull();
    const [row] = await db.select().from(transactions).where(eq(transactions.id, ledger.id));
    expect(row.accountId).toBe(account.id);
    expect(await bankRow(bank.id)).toBeDefined();
  });

  it("removes bank data with the account but keeps pending revocations", async () => {
    const { user, connection, bank } = await syncedPurchase();
    const db = getDb();
    const [revocation] = await db
      .insert(bankTokenRevocations)
      .values({ accessTokenEncrypted: "ciphertext", keyVersion: 1 })
      .returning();
    await db.delete(users).where(eq(users.id, user.id));
    expect(await bankRow(bank.id)).toBeUndefined();
    expect(
      await db.select().from(bankConnections).where(eq(bankConnections.id, connection.id)),
    ).toEqual([]);
    expect(
      await db
        .select()
        .from(bankTokenRevocations)
        .where(eq(bankTokenRevocations.id, revocation.id)),
    ).toHaveLength(1);
  });

  it("lets one ledger row stand for only one bank transaction", async () => {
    const { user, account, ledger } = await syncedPurchase();
    await expect(
      getDb().insert(bankTransactions).values({
        userId: user.id,
        accountId: account.id,
        plaidTransactionId: randomUUID(),
        merchant: "MARKET 042",
        amountCents: -4210,
        occurredOn: "2026-12-07",
        transactionId: ledger.id,
        state: "linked",
      }),
    ).rejects.toThrow();
  });
});
