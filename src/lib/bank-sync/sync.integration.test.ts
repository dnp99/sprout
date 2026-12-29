// @vitest-environment node
import { randomBytes, randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { closeDb, getDb } from "@/db";
import {
  accounts,
  bankConnections,
  bankPending,
  bankTransactions,
  categories,
  merchantRules,
  notificationJobs,
  notificationPreferences,
  sessions,
  transactions,
  users,
} from "@/db/schema";
import { acceptBalances } from "./balances";
import { bankSyncConfig } from "./config";
import { disconnectBank, listConnections } from "./connections";
import type { PlaidTransaction, TransactionsPage } from "./plaid-api";
import { listPending } from "./pending";
import { claimSync, runSync, syncAllConnections, syncConnection } from "./sync";
import { encryptToken } from "./token-crypto";
import { createSession } from "@/lib/auth/sessionRepository";
import { dispatchNotifications } from "@/lib/notifications/delivery";
import { savePreferences, subscribe } from "@/lib/notifications/repository";
import { listRecentTransactions, updateTransaction } from "@/lib/transactions/repository";

const push = vi.hoisted(() => vi.fn());
vi.mock("web-push", () => ({ default: { sendNotification: push } }));
const access = vi.hoisted(() => ({ on: true }));
vi.mock("@/lib/feature-flags/repository", () => ({ hasFeature: async () => access.on }));
const categorizeMerchants = vi.hoisted(() => vi.fn());
vi.mock("@/lib/import/ai-categorize", () => ({ categorizeMerchants }));

const url = process.env.GROUP_TEST_DATABASE_URL;

describe.skipIf(!url)("bank syncing in isolated PostgreSQL", () => {
  /** Replies to /transactions/sync, in order; a string is a Plaid error code. */
  let replies: (Partial<TransactionsPage> | string)[];
  let cursors: (string | undefined)[];
  let onCall: (() => Promise<unknown>) | null;
  /** What /accounts/get says each account holds; a string is a Plaid error code. */
  let held: Record<string, number | null> | string;
  let balanceCalls: number;
  let user: string, connection: string, chequing: string, visa: string;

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
    access.on = true;
    replies = [];
    cursors = [];
    onCall = null;
    held = {};
    balanceCalls = 0;
    categorizeMerchants.mockReset().mockResolvedValue(new Map());
    vi.stubGlobal("fetch", async (input: string, init: RequestInit) => {
      const path = new URL(input).pathname;
      if (path === "/item/remove") return Response.json({});
      if (path === "/accounts/get") {
        balanceCalls++;
        if (typeof held === "string") return Response.json({ error_code: held }, { status: 400 });
        return Response.json({
          accounts: Object.entries(held).map(([name, current]) => ({
            account_id: `${name}-${connection}`,
            subtype: name === "Chequing" && current !== -20 ? "checking" : null,
            balances: { current, iso_currency_code: "CAD" },
          })),
          item: {},
        });
      }
      if (path !== "/transactions/sync") throw new Error(`Unexpected Plaid call ${path}`);
      cursors.push(JSON.parse(String(init.body)).cursor);
      await onCall?.();
      const reply = replies.shift() ?? {};
      if (typeof reply === "string") return Response.json({ error_code: reply }, { status: 400 });
      return Response.json({
        added: [],
        modified: [],
        removed: [],
        has_more: false,
        next_cursor: `cursor-${cursors.length}`,
        ...reply,
      });
    });

    const db = getDb();
    await db.delete(bankConnections);
    [{ id: user }] = await db
      .insert(users)
      .values({ name: "Alex", email: `${randomUUID()}@example.test` })
      .returning();
    [{ id: connection }] = await db
      .insert(bankConnections)
      .values({
        userId: user,
        plaidItemId: randomUUID(),
        institutionName: "Example Bank",
        ...encryptToken("access", bankSyncConfig()!.tokenKeys),
        startDate: "2026-12-01",
      })
      .returning();
    const account = async (name: string, type: string) => {
      const [row] = await db
        .insert(accounts)
        .values({
          userId: user,
          name,
          type,
          bankConnectionId: connection,
          plaidAccountId: `${name}-${connection}`,
        })
        .returning();
      return row.id;
    };
    chequing = await account("Chequing", "depository");
    visa = await account("Visa", "credit");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  const plaid = (id: string, over: Partial<PlaidTransaction> = {}): PlaidTransaction => ({
    transaction_id: `${id}-${connection}`,
    account_id: `Chequing-${connection}`,
    amount: 10,
    iso_currency_code: "CAD",
    date: "2026-12-05",
    authorized_date: "2026-12-04",
    name: "Corner Cafe",
    merchant_name: null,
    pending: false,
    personal_finance_category: null,
    ...over,
  });
  const removed = (id: string) => ({ transaction_id: `${id}-${connection}` });
  const sync = (...pages: typeof replies) => {
    replies = pages;
    return syncConnection(connection);
  };
  const ledger = () =>
    getDb()
      .select()
      .from(transactions)
      .where(eq(transactions.userId, user))
      .orderBy(transactions.merchant);
  const records = () =>
    getDb().select().from(bankTransactions).where(eq(bankTransactions.userId, user));
  const status = async () =>
    (await getDb().select().from(bankConnections).where(eq(bankConnections.id, connection)))[0];
  const edit = async (set: Partial<typeof transactions.$inferInsert>) =>
    getDb()
      .update(transactions)
      .set({ ...set, updatedAt: new Date(Date.now() + 5) })
      .where(eq(transactions.userId, user));

  it("adds posted purchases from the chosen accounts since the start date", async () => {
    expect(
      await sync(
        {
          added: [
            plaid("cafe"),
            plaid("early", { authorized_date: "2026-11-30" }),
            plaid("pending", { pending: true }),
            plaid("dollars", { iso_currency_code: "USD" }),
            plaid("unchosen", { account_id: "savings" }),
          ],
          has_more: true,
        },
        {
          added: [plaid("refund", { name: "Shoes", amount: -5, account_id: `Visa-${connection}` })],
        },
      ),
    ).toBe(true);
    expect(await ledger()).toMatchObject([
      {
        merchant: "Corner Cafe",
        amountCents: -1000,
        accountId: chequing,
        source: "bank",
        status: "posted",
        occurredAt: new Date("2026-12-04T12:00:00Z"),
      },
      { merchant: "Shoes", amountCents: 500, kind: "reimbursement", accountId: visa },
    ]);
    expect(await records()).toHaveLength(2);
    expect(cursors).toEqual([undefined, "cursor-1"]);
    expect(await status()).toMatchObject({ cursor: "cursor-2", syncLockedUntil: null });
    expect((await status()).lastSyncedAt).not.toBeNull();

    await sync();
    expect(cursors[2]).toBe("cursor-2");
  });

  it("shows a pending purchase without counting it, until it posts", async () => {
    const shown = async () =>
      (await listPending(user)).map((row) => [row.merchant, row.amountCents]);
    const hold = plaid("hold", { pending: true, amount: 40, merchant_name: "Fuel Stop" });
    replies = [
      {
        added: [
          hold,
          plaid("early", { pending: true, authorized_date: "2026-11-30" }),
          plaid("elsewhere", { pending: true, account_id: "not-chosen" }),
        ],
      },
    ];
    await syncConnection(connection);
    expect(await shown()).toEqual([["Fuel Stop", -4000]]);
    const ledger = () => getDb().select().from(transactions).where(eq(transactions.userId, user));
    expect(await ledger()).toEqual([]);

    replies = [{ modified: [{ ...hold, amount: 45 }] }];
    await syncConnection(connection);
    expect(await shown()).toEqual([["Fuel Stop", -4500]]);

    // Hidden while the bank cannot say whether it is still pending.
    const status = (value: string) =>
      getDb()
        .update(bankConnections)
        .set({ status: value })
        .where(eq(bankConnections.id, connection));
    await status("needs_reconnect");
    expect(await shown()).toEqual([]);
    await status("active");

    replies = [
      {
        added: [plaid("posted", { amount: 46.5, merchant_name: "Fuel Stop" })],
        removed: [removed("hold")],
      },
    ];
    await syncConnection(connection);
    expect(await shown()).toEqual([]);
    expect((await ledger()).map((row) => row.amountCents)).toEqual([-4650]);
  });

  it("forgets pending purchases when the bank is disconnected", async () => {
    replies = [{ added: [plaid("hold", { pending: true })] }];
    await syncConnection(connection);
    expect(await listPending(user)).toMatchObject([{ accountId: chequing }]);
    await disconnectBank(user, connection);
    expect(await getDb().select().from(bankPending)).toEqual([]);
  });

  describe("alerts", () => {
    const today = "2026-12-25";
    async function device(owner: string, bankActivity: boolean) {
      const { token } = await createSession(owner);
      const [session] = await getDb().select().from(sessions).where(eq(sessions.token, token));
      await savePreferences(owner, {
        groupActivity: false,
        weeklyReminder: false,
        bankActivity,
        locale: "en-CA",
        timeZone: "America/Toronto",
      });
      await subscribe(owner, session.id, {
        endpoint: `https://fcm.googleapis.com/fcm/send/${randomUUID()}`,
        p256dh: "B".repeat(87),
        auth: "a".repeat(22),
      });
    }
    /** Deliver as if it were morning, whatever time the test runs. */
    async function deliver() {
      push.mockReset().mockResolvedValue({ statusCode: 201 });
      await getDb()
        .update(notificationJobs)
        .set({ availableAt: new Date(0) });
      await dispatchNotifications();
      return push.mock.calls.map(([, payload]) => JSON.parse(payload));
    }
    beforeEach(async () => {
      for (const key of ["VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "VAPID_SUBJECT"])
        vi.stubEnv(key, "test");
      const db = getDb();
      await db.delete(notificationJobs);
      await db
        .update(bankConnections)
        .set({ createdAt: new Date(`${today}T17:00:00Z`) })
        .where(eq(bankConnections.id, connection));
    });

    it("sends one count per sync, only for news, and only after opting in", async () => {
      await device(user, false);
      replies = [{ added: [plaid("before", { authorized_date: today })] }];
      await syncConnection(connection);
      expect(await deliver()).toEqual([]);

      await savePreferences(user, {
        groupActivity: false,
        weeklyReminder: false,
        bankActivity: true,
        locale: "en-CA",
        timeZone: "America/Toronto",
      });
      // Loading history, and then a sync that brings nothing, are not news.
      replies = [{ added: [plaid("old", { authorized_date: "2026-12-24", amount: 41 })] }, {}];
      await syncConnection(connection);
      await syncConnection(connection);
      expect(await deliver()).toEqual([]);

      replies = [
        {
          added: [
            plaid("one", { authorized_date: today, amount: 51 }),
            plaid("two", { authorized_date: today, amount: 52 }),
            plaid("older", { authorized_date: "2026-12-23", amount: 53 }),
          ],
        },
      ];
      await syncConnection(connection);
      expect(await deliver()).toEqual([
        expect.objectContaining({
          title: "New from your bank",
          body: "2 transactions were added.",
          url: "/transactions",
        }),
      ]);
      expect(await deliver()).toEqual([]);
    });

    it("leaves out what was deleted or switched off before it was sent", async () => {
      await device(user, true);
      const sync = async (id: string, amount: number) => {
        replies = [{ added: [plaid(id, { authorized_date: today, amount })] }];
        await syncConnection(connection);
      };
      await sync("gone", 61);
      expect(await getDb().select().from(notificationJobs)).toHaveLength(1);
      await getDb().delete(transactions).where(eq(transactions.userId, user));
      expect(await deliver()).toEqual([]);

      await sync("muted", 62);
      await getDb()
        .update(notificationPreferences)
        .set({ bankActivity: false })
        .where(eq(notificationPreferences.userId, user));
      expect(await deliver()).toEqual([]);
    });
  });

  it("saves balances only after the person agrees, and deletes them on disconnecting", async () => {
    const shown = async () => {
      const [bank] = await listConnections(user);
      return [bank.showsBalances, ...bank.accounts.map((account) => account.balanceCents)];
    };
    const stored = async () =>
      (await getDb().select().from(accounts).where(eq(accounts.userId, user))).map(
        (row) => row.currentBalanceCents,
      );
    held = { Chequing: 1500.29, Visa: 420.1, Unchosen: 5 };
    await sync({});
    expect(balanceCalls).toBe(0);
    expect(await shown()).toEqual([false, null, null]);

    expect(await acceptBalances(user)).toEqual([connection]);
    expect(await acceptBalances(user)).toEqual([]);
    await sync({});
    expect(await shown()).toEqual([true, 150029, 42010]);
    held = { Chequing: -20, Visa: null };
    await sync({});
    expect(await shown()).toEqual([true, -2000, null]);

    // The kind is learned from the same reply, and outlives one that leaves it out.
    expect((await listConnections(user))[0].accounts.map((account) => account.subtype)).toEqual([
      "checking",
      null,
    ]);

    // Purchases still arrive, and an old balance is not passed off as today's.
    held = "INTERNAL_SERVER_ERROR";
    expect(await sync({ added: [plaid("a")] })).toBe(true);
    expect(await ledger()).toHaveLength(1);
    expect(await shown()).toEqual([true, null, null]);

    // A bank that needs signing in to keeps the balances of its last sync.
    held = { Chequing: 10, Visa: 0 };
    await sync({});
    await sync("ITEM_LOGIN_REQUIRED");
    expect(await shown()).toEqual([true, 1000, 0]);

    const [other] = await getDb()
      .insert(accounts)
      .values({ userId: user, name: "Other", currentBalanceCents: 700 })
      .returning();
    await disconnectBank(user, connection);
    expect((await stored()).filter((cents) => cents !== null)).toEqual([700]);
    expect(other.currentBalanceCents).toBe(700);
  });

  it("keeps waiting while Plaid is still preparing a new bank", async () => {
    expect(await sync({ next_cursor: "" })).toBe(true);
    expect((await status()).cursor).toBeNull();
  });

  it("chooses categories by rule, then AI, and never for income or transfers", async () => {
    const [food, fun] = await getDb()
      .insert(categories)
      .values(["Food", "Fun"].map((name) => ({ userId: user, name, emoji: "🍎", color: "#888" })))
      .returning();
    await getDb()
      .insert(merchantRules)
      .values({ userId: user, pattern: "CORNER CAFE", categoryId: food.id, source: "manual" });
    categorizeMerchants.mockResolvedValue(new Map([["Lake Tours", "Fun"]]));
    await sync({
      added: [
        plaid("cafe"),
        plaid("tours", { name: "Lake Tours" }),
        plaid("pay", { name: "Payroll", amount: -900 }),
        plaid("save", {
          name: "To savings",
          personal_finance_category: { primary: "", detailed: "TRANSFER_OUT_SAVINGS" },
        }),
      ],
    });
    expect((await ledger()).map((row) => [row.merchant, row.categoryId, row.kind])).toEqual([
      ["Corner Cafe", food.id, "expense"],
      ["Lake Tours", fun.id, "expense"],
      ["Payroll", null, "income"],
      ["To savings", null, "transfer"],
    ]);
    expect(categorizeMerchants.mock.calls[0][0]).toEqual(["Lake Tours"]);
  });

  it("survives a category deleted while AI was choosing it", async () => {
    await getDb()
      .insert(categories)
      .values({ userId: user, name: "Fun", emoji: "🎈", color: "#888" });
    categorizeMerchants.mockImplementation(async () => {
      await getDb().delete(categories).where(eq(categories.userId, user));
      return new Map([["Corner Cafe", "Fun"]]);
    });
    expect(await sync({ added: [plaid("cafe")] })).toBe(true);
    expect(await ledger()).toMatchObject([{ categoryId: null }]);
  });

  it("follows the bank's corrections but not over the person's own", async () => {
    await sync({ added: [plaid("cafe")] });
    await sync({ modified: [plaid("cafe", { amount: 12, name: "CAFE 9" })] });
    expect(await ledger()).toMatchObject([{ amountCents: -1200, merchant: "Corner Cafe" }]);

    await edit({ amountCents: -600, note: "My half" });
    await sync({ modified: [plaid("cafe", { amount: 14, authorized_date: "2026-12-06" })] });
    expect(await ledger()).toMatchObject([
      { amountCents: -600, note: "My half", occurredAt: new Date("2026-12-06T12:00:00Z") },
    ]);
    expect(await records()).toMatchObject([{ amountCents: -1400, occurredOn: "2026-12-06" }]);
  });

  it("removes what the bank withdraws, unless it was edited", async () => {
    await sync({ added: [plaid("cafe")] });
    // A correction from the bank is not an edit by the person.
    await sync({ modified: [plaid("cafe", { amount: 12 })] });
    await sync({ removed: [removed("cafe")] });
    expect(await ledger()).toEqual([]);
    expect(await records()).toEqual([]);

    await sync({ added: [plaid("lunch")] });
    await edit({ note: "With Taylor" });
    await sync({ modified: [plaid("lunch", { amount: 12 })] });
    await sync({ removed: [removed("lunch")] });
    expect(await ledger()).toMatchObject([{ note: "With Taylor", amountCents: -1200 }]);
    expect(await records()).toMatchObject([{ state: "review" }]);
  });

  it("only unlinks an entry the person made themselves", async () => {
    await sync({ added: [plaid("cafe")] });
    await getDb()
      .update(bankTransactions)
      .set({ createdLedgerRow: false })
      .where(eq(bankTransactions.userId, user));
    await sync({ removed: [removed("cafe")] });
    expect(await ledger()).toHaveLength(1);
    expect(await records()).toEqual([]);
  });

  it("does not bring back a purchase the person deleted", async () => {
    await sync({ added: [plaid("cafe")] });
    await getDb().delete(transactions).where(eq(transactions.userId, user));
    await sync({ modified: [plaid("cafe", { amount: 12 })] });
    await sync({ added: [plaid("cafe")] });
    expect(await ledger()).toEqual([]);
    expect(await records()).toMatchObject([{ transactionId: null }]);
  });

  it("names the account on what the bank added or matched, also after an edit", async () => {
    await getDb()
      .insert(transactions)
      .values([
        {
          userId: user,
          merchant: "Typed lunch",
          amountCents: -2500,
          occurredAt: new Date("2026-12-04T12:00:00Z"),
        },
        {
          userId: user,
          merchant: "Cash only",
          amountCents: -300,
          occurredAt: new Date("2026-12-04T12:00:00Z"),
        },
      ]);
    await sync({
      added: [
        plaid("cafe"),
        plaid("lunch", { name: "Typed lunch", amount: 25, account_id: `Visa-${connection}` }),
      ],
    });
    const rows = await listRecentTransactions(user);
    const account = Object.fromEntries(rows.map((row) => [row.merchant, row.bankAccount]));
    expect(rows).toHaveLength(3);
    expect(account).toEqual({
      "Corner Cafe": { id: chequing, name: "Chequing", mask: null },
      "Typed lunch": { id: visa, name: "Visa", mask: null },
      "Cash only": undefined,
    });
    const cafe = rows.find((row) => row.merchant === "Corner Cafe")!;
    const edited = await updateTransaction(user, cafe.id, {
      merchant: "Cafe",
      amountCents: -1000,
      categoryId: null,
      incomeSourceId: null,
      note: null,
      kind: "expense",
      excludeFromBudget: false,
    });
    expect(edited!.bankAccount).toEqual({ id: chequing, name: "Chequing", mask: null });
    // Disconnecting ends syncing, not where these came from.
    await disconnectBank(user, connection);
    const after = await listRecentTransactions(user);
    expect(after.filter((row) => row.bankAccount)).toHaveLength(2);
  });

  it("starts again from the first page when the data changes meanwhile", async () => {
    await sync(
      { added: [plaid("stale")], has_more: true },
      "TRANSACTIONS_SYNC_MUTATION_DURING_PAGINATION",
      { added: [plaid("cafe")] },
    );
    expect(cursors).toEqual([undefined, "cursor-1", undefined]);
    expect(await records()).toMatchObject([{ plaidTransactionId: `cafe-${connection}` }]);
  });

  it("saves nothing from a failed sync, then repeats it without duplicates", async () => {
    expect(await sync({ added: [plaid("cafe")], has_more: true }, "INTERNAL_SERVER_ERROR")).toBe(
      false,
    );
    expect(await ledger()).toEqual([]);
    expect(await status()).toMatchObject({
      cursor: null,
      status: "active",
      syncLockedUntil: null,
      lastErrorCode: "INTERNAL_SERVER_ERROR",
    });
    await sync({ added: [plaid("cafe")] });
    await sync({ added: [plaid("cafe")] });
    expect(await ledger()).toHaveLength(1);
    expect((await status()).lastErrorCode).toBeNull();
  });

  it("notices a bank that needs a new sign-in, and when it works again", async () => {
    await sync("ITEM_LOGIN_REQUIRED");
    expect((await status()).status).toBe("needs_reconnect");
    await sync();
    expect((await status()).status).toBe("active");
  });

  it("keeps syncing a bank about to end access, without forgetting to say so", async () => {
    await getDb()
      .update(bankConnections)
      .set({ status: "expiring" })
      .where(eq(bankConnections.id, connection));
    expect(await sync({ added: [plaid("cafe")] })).toBe(true);
    expect(await ledger()).toHaveLength(1);
    expect((await status()).status).toBe("expiring");
    await sync("ITEM_LOGIN_REQUIRED");
    expect((await status()).status).toBe("needs_reconnect");
  });

  it("lets one sync run at a time, and ignores one that lost its lock", async () => {
    const first = await claimSync({ id: connection });
    expect(await claimSync({ id: connection })).toBe("busy");
    if (!first || first === "busy") throw new Error("expected a claim");
    // As if the first had crashed or stalled past its time limit.
    await getDb()
      .update(bankConnections)
      .set({ syncLockedUntil: new Date(0) })
      .where(eq(bankConnections.id, connection));
    const second = await claimSync({ id: connection });
    if (!second || second === "busy") throw new Error("expected a claim");
    replies = [{ added: [plaid("cafe")] }];
    expect(await runSync(first)).toBe(false);
    expect(await ledger()).toEqual([]);
    replies = [{ added: [plaid("cafe")] }];
    expect(await runSync(second)).toBe(true);
    expect(await ledger()).toHaveLength(1);
  });

  it("adds nothing when the bank is disconnected during a sync", async () => {
    onCall = () => disconnectBank(user, connection);
    expect(await sync({ added: [plaid("cafe")] })).toBe(false);
    expect(await ledger()).toEqual([]);
  });

  it("syncs every bank daily, except where the feature is off or unfinished", async () => {
    replies = [{ added: [plaid("cafe")] }];
    expect(await syncAllConnections(5000)).toMatchObject({ synced: 1, remaining: 0 });
    expect(await syncAllConnections(0)).toMatchObject({ synced: 0, remaining: 1 });
    access.on = false;
    expect(await syncAllConnections(5000)).toMatchObject({ synced: 0, skipped: 1 });
    access.on = true;
    await getDb()
      .update(bankConnections)
      .set({ status: "choosing" })
      .where(and(eq(bankConnections.id, connection)));
    expect(await claimSync({ id: connection })).toBeNull();
    expect(await ledger()).toHaveLength(1);
  });

  it("links a typed purchase, keeping what the person wrote", async () => {
    const [typed] = await getDb()
      .insert(transactions)
      .values({
        userId: user,
        merchant: "Cafe",
        note: "With Taylor",
        amountCents: -1000,
        occurredAt: new Date("2026-12-03T00:00:00Z"),
      })
      .returning();
    await sync({ added: [plaid("cafe")] });
    expect(await ledger()).toMatchObject([{ id: typed.id, merchant: "Cafe", note: "With Taylor" }]);
    expect(await records()).toMatchObject([
      { transactionId: typed.id, createdLedgerRow: false, state: "linked" },
    ]);
    await sync({ modified: [plaid("cafe", { amount: 11 })] });
    expect(await ledger()).toMatchObject([{ amountCents: -1000 }]);
  });

  it("keeps a possible duplicate out of Personal until it is answered", async () => {
    await getDb()
      .insert(transactions)
      .values({
        userId: user,
        merchant: "Snack",
        amountCents: -1000,
        occurredAt: new Date("2026-12-04T12:00:00Z"),
      });
    await sync({ added: [plaid("cafe")] });
    expect(await ledger()).toMatchObject([{ merchant: "Snack" }]);
    expect(await records()).toMatchObject([{ state: "review", transactionId: null }]);
  });

  it("continues a purchase that Plaid replaces under a new id", async () => {
    await sync({ added: [plaid("cafe")] });
    await edit({ note: "With Taylor" });
    const [before] = await ledger();
    await sync({
      removed: [removed("cafe")],
      added: [plaid("again", { authorized_date: "2026-12-05" })],
    });
    expect(await ledger()).toMatchObject([
      { id: before.id, note: "With Taylor", occurredAt: new Date("2026-12-05T12:00:00Z") },
    ]);
    expect(await records()).toMatchObject([
      { plaidTransactionId: `again-${connection}`, state: "linked" },
    ]);
  });

  it("does not repeat history when a bank is connected again", async () => {
    await sync({
      added: [plaid("cafe"), plaid("gone", { name: "Lake Tours" })],
    });
    await getDb().delete(transactions).where(eq(transactions.merchant, "Lake Tours"));
    await disconnectBank(user, connection);
    const earlier = connection;
    [{ id: connection }] = await getDb()
      .insert(bankConnections)
      .values({
        userId: user,
        plaidItemId: randomUUID(),
        institutionName: "Example Bank",
        ...encryptToken("access", bankSyncConfig()!.tokenKeys),
        startDate: "2026-12-01",
        createdAt: new Date(Date.now() + 1000),
      })
      .returning();
    await getDb()
      .update(accounts)
      .set({ bankConnectionId: connection, plaidAccountId: `Chequing-${connection}` })
      .where(eq(accounts.id, chequing));
    await sync({
      added: [plaid("cafe"), plaid("gone", { name: "Lake Tours" }), plaid("new", { amount: 7 })],
    });
    expect((await ledger()).map((row) => row.amountCents).sort()).toEqual([-1000, -700]);
    expect((await records()).some((row) => row.plaidTransactionId.endsWith(earlier))).toBe(false);
  });
});
