// @vitest-environment node
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { closeDb, getDb } from "@/db";
import {
  accounts,
  announcements,
  bankConnections,
  bankTransactions,
  groups,
  transactions,
  users,
} from "@/db/schema";
import { entry, fixture, mutate, user } from "@/lib/groups/integration-fixtures";
import { readInbox, updateInbox } from "./repository";

const url = process.env.GROUP_TEST_DATABASE_URL;
const DAY = 86_400_000;
const ago = (days: number) => new Date(Date.now() - days * DAY);

describe.skipIf(!url)("the bell in isolated PostgreSQL", () => {
  beforeAll(async () => {
    if (!url || !/^\/sprout_groups_test_\d+$/.test(new URL(url).pathname))
      throw Error("Refusing non-test database");
    await closeDb();
    process.env.DATABASE_URL = url;
  });
  beforeEach(async () => {
    await getDb().delete(announcements);
  });
  afterAll(closeDb);

  const read = (id: string) => readInbox(id, "en-CA");
  async function longTimeUser() {
    const id = await user();
    await getDb()
      .update(users)
      .set({ createdAt: ago(90) })
      .where(eq(users.id, id));
    return id;
  }

  it("shows only announcements that are out, recent, still running and after signing up", async () => {
    const [old, newcomer] = [await longTimeUser(), await user()];
    const row = (title: string, publishedAt: Date, endsAt: Date | null = null) => ({
      title,
      body: "Body",
      publishedAt,
      endsAt,
    });
    await getDb()
      .insert(announcements)
      .values([
        row("Current", ago(1), ago(-1)),
        row("Ended", ago(2), ago(1)),
        row("Scheduled", ago(-1)),
        row("Expired", ago(31)),
      ]);
    expect((await read(old)).map((item) => item.title)).toEqual(["Current"]);
    expect(await read(newcomer)).toEqual([]);
  });

  it("refuses an announcement link that leaves Sprout", async () => {
    const add = (href: string) =>
      getDb().insert(announcements).values({ title: "News", body: "Body", href });
    await expect(add("//example.com")).rejects.toThrow();
    await expect(add("https://example.com")).rejects.toThrow();
    await add("/trends");
  });

  it("tells other members, without push, and never the person who did it", async () => {
    const f = await fixture();
    await getDb().update(users).set({ name: "Alex" }).where(eq(users.id, f.a));
    await getDb().update(groups).set({ name: "Maple House" }).where(eq(groups.id, f.g));
    await entry(f, {}, false);
    expect(await read(f.b)).toMatchObject([
      {
        kind: "group",
        title: "Maple House",
        body: "Alex added an expense of $120.00 at Groceries.",
        href: `/groups/${f.g}/transactions`,
        unread: true,
      },
    ]);
    expect(await read(f.a)).toEqual([]);
    expect(await read(f.c)).toEqual([]);
  });

  it("replaces a deleted record's news, and takes a group's news away with membership", async () => {
    const f = await fixture();
    const saved = await entry(f, {}, false);
    await mutate(f.a, f.g, { type: "void", id: saved.id, version: 0, reason: "" });
    expect((await read(f.b)).map((item) => item.body)).toEqual([
      "Member deleted an expense of $120.00 at Groceries.",
    ]);
    await mutate(f.a, f.g, { type: "remove", id: f.bm });
    expect(await read(f.b)).toEqual([]);
  });

  it("reads and clears through the newest item shown, and never moves backwards", async () => {
    const f = await fixture();
    await entry(f, {}, false);
    const [first] = await read(f.b);
    await updateInbox(f.b, { type: "read", through: first.at });
    expect((await read(f.b)).map((item) => item.unread)).toEqual([false]);

    await entry(f, { merchant: "Bakery" }, false);
    const both = await read(f.b);
    expect(both.map((item) => item.unread)).toEqual([true, false]);
    await updateInbox(f.b, { type: "clear", through: first.at });
    expect((await read(f.b)).map((item) => item.id)).toEqual([both[0].id]);

    await updateInbox(f.b, { type: "clear", through: both[0].at });
    await updateInbox(f.b, { type: "clear", through: first.at });
    expect(await read(f.b)).toEqual([]);
  });

  it("counts each bank sync once, without loaded history, until the bank is disconnected", async () => {
    const id = await longTimeUser();
    const db = getDb();
    const [bank] = await db
      .insert(bankConnections)
      .values({
        userId: id,
        plaidItemId: randomUUID(),
        institutionName: "Maple Bank",
        accessTokenEncrypted: "test",
        keyVersion: 1,
        startDate: "2026-01-01",
        createdAt: ago(10),
      })
      .returning();
    const [account] = await db
      .insert(accounts)
      .values({ userId: id, name: "Chequing", bankConnectionId: bank.id })
      .returning();
    const day = (days: number) => ago(days).toISOString().slice(0, 10);
    const synced = async (state: string, occurredOn: string, createdAt: Date) => {
      const [ledger] =
        state === "linked"
          ? await db
              .insert(transactions)
              .values({ userId: id, merchant: "Market", amountCents: -500, occurredAt: createdAt })
              .returning()
          : [];
      await db.insert(bankTransactions).values({
        userId: id,
        accountId: account.id,
        plaidTransactionId: randomUUID(),
        merchant: "Market",
        amountCents: -500,
        occurredOn,
        state,
        createdLedgerRow: !!ledger,
        transactionId: ledger?.id,
        createdAt,
      });
    };
    const sync = ago(1);
    await synced("linked", day(2), sync);
    await synced("linked", day(2), sync);
    await synced("review", day(2), sync);
    await synced("linked", day(20), sync); // from before connecting
    await synced("linked", day(20), ago(9)); // a sync of nothing but history
    await synced("dismissed", day(2), ago(3));
    expect(await read(id)).toMatchObject([
      {
        kind: "bank",
        body: "2 transactions were added. 1 needs a quick check.",
        href: "/transactions",
      },
    ]);
    await db.update(accounts).set({ bankConnectionId: null }).where(eq(accounts.id, account.id));
    expect(await read(id)).toEqual([]);
  });
});
