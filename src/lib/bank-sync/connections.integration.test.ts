// @vitest-environment node
import { randomBytes, randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { closeDb, getDb } from "@/db";
import { accounts, bankConnections, bankTokenRevocations, transactions, users } from "@/db/schema";
import { deleteUser } from "@/lib/auth/account";
import { bankSyncConfig } from "./config";
import {
  accountOptions,
  disconnectBank,
  finishConnection,
  listConnections,
  startConnection,
} from "./connections";
import { createReconnectToken, finishReconnect, markExpiring } from "./reconnect";
import { expireUnfinishedConnections, processRevocations } from "./revocations";

const url = process.env.GROUP_TEST_DATABASE_URL;

describe.skipIf(!url)("bank connections in isolated PostgreSQL", () => {
  /** Tokens Plaid was asked to revoke, and what it answers. */
  let removed: string[];
  let removeFails: string | null;
  let accountsFail: string | null;
  let linkRequest: Record<string, unknown>;
  let user: string;

  beforeAll(async () => {
    if (!url || !/^\/sprout_groups_test_\d+$/.test(new URL(url).pathname))
      throw Error("Refusing non-test database");
    await closeDb();
    process.env.DATABASE_URL = url;
  });
  afterAll(closeDb);

  beforeEach(async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("PLAID_CLIENT_ID", "client");
    vi.stubEnv("PLAID_SECRET", "secret");
    vi.stubEnv("PLAID_ENV", "sandbox");
    vi.stubEnv("BANK_TOKEN_KEYS", `1:${randomBytes(32).toString("base64")}`);
    removed = [];
    removeFails = null;
    accountsFail = null;
    vi.stubGlobal("fetch", fakePlaid);
    await getDb().delete(bankTokenRevocations);
    await getDb().delete(bankConnections);
    user = await person();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  /** A public token names its item, so each sign-in gets a predictable result.
   *  Account ids are new for every item, as they are at Plaid. */
  async function fakePlaid(input: string | URL | Request, init?: RequestInit) {
    const path = new URL(String(input)).pathname;
    const body = JSON.parse(String(init?.body));
    if (path === "/item/public_token/exchange")
      return Response.json({
        access_token: `access-${body.public_token}`,
        item_id: `item-${body.public_token}`,
      });
    if (path === "/link/token/create") {
      linkRequest = body;
      return Response.json({ link_token: "link" });
    }
    if (path === "/accounts/get") {
      if (accountsFail) return Response.json({ error_code: accountsFail }, { status: 400 });
      const account = (name: string, mask: string, type: string, currency = "CAD") => ({
        account_id: `${name}-${body.access_token}`,
        name,
        mask,
        type,
        balances: { iso_currency_code: currency },
      });
      return Response.json({
        accounts: [
          account("Chequing", "1234", "depository"),
          account("Visa", "5678", "credit"),
          account("US savings", "9999", "depository", "USD"),
        ],
        item: { institution_name: "Example Bank" },
      });
    }
    if (path === "/item/remove") {
      removed.push(body.access_token);
      return removeFails
        ? Response.json({ error_code: removeFails }, { status: 400 })
        : Response.json({ request_id: "ok" });
    }
    throw new Error(`Unexpected Plaid call ${path}`);
  }

  async function person() {
    const [row] = await getDb()
      .insert(users)
      .values({ name: "Alex", email: `${randomUUID()}@example.test` })
      .returning();
    return row.id;
  }
  const config = () => bankSyncConfig()!;
  const signIn = async (token: string = randomUUID()) => ({
    token,
    ...(await startConnection(config(), user, token)),
  });
  async function connected() {
    const { id, token } = await signIn();
    const { accounts: offered, today } = await accountOptions(config(), user, id);
    await finishConnection(config(), user, id, { accountIds: [offered[0].id], startDate: today });
    return { id, token };
  }
  const queue = () => getDb().select().from(bankTokenRevocations);

  it("stores a sign-in encrypted and waits for accounts to be chosen", async () => {
    const { id, token } = await signIn();
    const [row] = await getDb().select().from(bankConnections).where(eq(bankConnections.id, id));
    expect(row).toMatchObject({ status: "choosing", institutionName: "Example Bank" });
    expect(row.accessTokenEncrypted).not.toContain(token);
    const listed = JSON.stringify(await listConnections(user));
    expect(listed).not.toContain(row.accessTokenEncrypted);
    expect(listed).not.toContain(row.plaidItemId);
  });

  it("treats a repeated sign-in request as the same connection", async () => {
    const first = await signIn("same");
    expect((await signIn("same")).id).toBe(first.id);
    expect(removed).toEqual([]);
  });

  it("ends Plaid's access when a sign-in cannot be saved", async () => {
    await expect(startConnection(config(), randomUUID(), "orphan")).rejects.toThrow();
    expect(removed).toEqual(["access-orphan"]);
  });

  it("links only the chosen accounts and cannot be finished twice", async () => {
    const { id } = await connected();
    const [connection] = await listConnections(user);
    expect(connection).toMatchObject({ id, status: "active" });
    expect(connection).toMatchObject({
      lastSyncedAt: null,
      accounts: [{ name: "Chequing", mask: "1234", type: "depository" }],
    });
    await expect(accountOptions(config(), user, id)).rejects.toMatchObject({ status: 409 });
  });

  it("refuses unavailable accounts and dates without saving anything", async () => {
    const { id } = await signIn();
    const { accounts: offered, today } = await accountOptions(config(), user, id);
    const finish = (accountIds: unknown, startDate: unknown) =>
      finishConnection(config(), user, id, { accountIds, startDate });
    await expect(finish([offered[2].id], today)).rejects.toMatchObject({ status: 400 });
    await expect(finish([offered[0].id], "2020-01-01")).rejects.toMatchObject({ status: 400 });
    expect((await listConnections(user))[0]).toMatchObject({ status: "choosing", accounts: [] });
  });

  it("keeps one person's bank out of another's reach", async () => {
    const { id, token } = await connected();
    const other = await person();
    expect(await listConnections(other)).toEqual([]);
    await expect(accountOptions(config(), other, id)).rejects.toMatchObject({ status: 404 });
    await disconnectBank(other, id);
    await expect(startConnection(config(), other, token)).rejects.toMatchObject({ status: 409 });
    expect(removed).toEqual([]);
    expect(await listConnections(user)).toHaveLength(1);
  });

  it("reconnects the same bank, once Plaid agrees it works", async () => {
    const { id, token } = await connected();
    const read = async () =>
      (await getDb().select().from(bankConnections).where(eq(bankConnections.id, id)))[0];
    await getDb()
      .update(bankConnections)
      .set({ status: "needs_reconnect", lastErrorCode: "ITEM_LOGIN_REQUIRED", cursor: "here" })
      .where(eq(bankConnections.id, id));
    const before = await read();
    expect(await createReconnectToken(config(), user, id, "en")).toBe("link");
    expect(linkRequest).toMatchObject({ access_token: `access-${token}` });
    expect(linkRequest).not.toHaveProperty("products");

    accountsFail = "ITEM_LOGIN_REQUIRED";
    await expect(finishReconnect(config(), user, id)).rejects.toMatchObject({ code: accountsFail });
    expect((await read()).status).toBe("needs_reconnect");
    accountsFail = null;
    await finishReconnect(config(), user, id);
    expect(await read()).toEqual({
      ...before,
      status: "active",
      lastErrorCode: null,
      updatedAt: expect.any(Date),
    });
    expect(await listConnections(user)).toHaveLength(1);
  });

  it("refuses to reconnect someone else's bank, or one still being set up", async () => {
    const { id } = await connected();
    const other = await person();
    const { id: unfinished } = await signIn();
    for (const [owner, bank, status] of [
      [other, id, 404],
      [user, unfinished, 409],
    ] as const) {
      await expect(createReconnectToken(config(), owner, bank, "en")).rejects.toMatchObject({
        status,
      });
      await expect(finishReconnect(config(), owner, bank)).rejects.toMatchObject({ status });
    }
  });

  it("marks only a working bank as about to expire", async () => {
    const { id, token } = await connected();
    const { id: unfinished, token: other } = await signIn();
    for (const item of [token, other]) await markExpiring(`item-${item}`);
    const states = Object.fromEntries((await listConnections(user)).map((c) => [c.id, c.status]));
    expect(states).toEqual({ [id]: "expiring", [unfinished]: "choosing" });
  });

  it("connects each account once, however often its bank is signed in to", async () => {
    await connected();
    const { id } = await signIn();
    const { accounts: offered, today } = await accountOptions(config(), user, id);
    expect(offered.map((a) => a.unavailable)).toEqual(["connected", null, "currency"]);
    const pick = (ids: string[]) =>
      finishConnection(config(), user, id, { accountIds: ids, startDate: today });
    await expect(pick([offered[0].id])).rejects.toMatchObject({ status: 400 });
    // Another account at the same bank is fine.
    await pick([offered[1].id]);
    expect((await listConnections(user)).map((c) => c.accounts.map((a) => a.name))).toEqual([
      ["Chequing"],
      ["Visa"],
    ]);

    // Someone else's connection to the same account, as in a couple, is their own.
    user = await person();
    await connected();
    expect((await listConnections(user))[0].accounts).toHaveLength(1);
  });

  it("lets only one of two sign-ins finishing together have the account", async () => {
    const choices = [await signIn(), await signIn()];
    const offers = await Promise.all(choices.map(({ id }) => accountOptions(config(), user, id)));
    const results = await Promise.allSettled(
      choices.map(({ id }, n) =>
        finishConnection(config(), user, id, {
          accountIds: [offers[n].accounts[0].id],
          startDate: offers[n].today,
        }),
      ),
    );
    expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    const rows = await getDb().select().from(accounts).where(eq(accounts.userId, user));
    expect(rows).toHaveLength(1);
  });

  it("disconnects, keeps transactions, and continues the same account later", async () => {
    const { id, token } = await connected();
    const [account] = await getDb().select().from(accounts).where(eq(accounts.userId, user));
    await getDb()
      .insert(transactions)
      .values({ userId: user, accountId: account.id, merchant: "Market", amountCents: -4210 });
    await disconnectBank(user, id);
    expect(removed).toEqual([`access-${token}`]);
    expect(await queue()).toEqual([]);
    expect(await listConnections(user)).toEqual([]);
    expect(await getDb().select().from(transactions).where(eq(transactions.userId, user))).toEqual([
      expect.objectContaining({ accountId: account.id }),
    ]);

    await connected();
    const after = await getDb().select().from(accounts).where(eq(accounts.userId, user));
    expect(after.map((row) => row.id)).toEqual([account.id]);
  });

  it("disconnects at once when Plaid is down, and retries only when due", async () => {
    const { id, token } = await connected();
    removeFails = "INTERNAL_SERVER_ERROR";
    await disconnectBank(user, id);
    expect(await listConnections(user)).toEqual([]);
    const [row] = await queue();
    expect(row.attempts).toBe(1);
    expect(row.availableAt.getTime()).toBeGreaterThan(Date.now() + 60_000);

    removeFails = null;
    expect(await processRevocations()).toEqual({ revoked: 0, failed: 0 });
    await getDb()
      .update(bankTokenRevocations)
      .set({ availableAt: new Date(0) });
    expect(await processRevocations()).toEqual({ revoked: 1, failed: 0 });
    expect(removed).toEqual([`access-${token}`, `access-${token}`]);
    expect(await queue()).toEqual([]);
  });

  it("counts access that is already gone as ended", async () => {
    const { id } = await connected();
    removeFails = "ITEM_NOT_FOUND";
    await disconnectBank(user, id);
    expect(await queue()).toEqual([]);
  });

  it("disconnects without any Plaid settings, keeping the token for later", async () => {
    const { id } = await connected();
    vi.stubEnv("PLAID_SECRET", "");
    await disconnectBank(user, id);
    expect(await listConnections(user)).toEqual([]);
    expect(await queue()).toHaveLength(1);
  });

  it("ends bank access when the Sprout account is deleted, even if Plaid is down", async () => {
    const { token } = await connected();
    removeFails = "INTERNAL_SERVER_ERROR";
    await deleteUser(user);
    expect(await getDb().select().from(users).where(eq(users.id, user))).toEqual([]);
    expect(removed).toEqual([`access-${token}`]);
    expect(await queue()).toHaveLength(1);
  });

  it("ends sign-ins abandoned for a day, but not finished connections", async () => {
    await signIn();
    const { id } = await connected();
    expect(await expireUnfinishedConnections()).toBe(0);
    await getDb()
      .update(bankConnections)
      .set({ createdAt: new Date(0) });
    expect(await expireUnfinishedConnections()).toBe(1);
    expect((await listConnections(user)).map((row) => row.id)).toEqual([id]);
    expect(await processRevocations()).toEqual({ revoked: 1, failed: 0 });
  });
});
