// @vitest-environment node
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { closeDb, getDb } from "@/db";
import {
  accounts,
  bankTransactions,
  groupActivity,
  groupEntries,
  transactionGroupLinks,
  transactions,
} from "@/db/schema";
import { fixture, snapshot } from "@/lib/groups/integration-fixtures";
import { mutateGroup } from "@/lib/groups/repository";
import { parseOperation } from "@/lib/groups/validation";

const url = process.env.GROUP_TEST_DATABASE_URL;

describe.skipIf(!url)("Move to group on isolated PostgreSQL", () => {
  let f: Awaited<ReturnType<typeof fixture>>;
  beforeAll(async () => {
    if (!url || !/^\/sprout_groups_test_\d+$/.test(new URL(url).pathname))
      throw Error("Refusing non-test database");
    await closeDb();
    process.env.DATABASE_URL = url;
  });
  afterAll(closeDb);
  beforeEach(async () => {
    f = await fixture();
  });

  const purchase = async (over: Partial<typeof transactions.$inferInsert> = {}) => {
    const [row] = await getDb()
      .insert(transactions)
      .values({
        userId: f.a,
        merchant: "Maple Cafe",
        amountCents: -2000,
        note: "Private note",
        occurredAt: new Date("2026-10-25T12:00:00Z"),
        ...over,
      })
      .returning();
    return row.id;
  };
  const request = async (movePersonalId: string, enabled: boolean, over = {}) =>
    parseOperation({
      type: "entry",
      entry: {
        kind: "expense",
        amountCents: 2000,
        merchant: "Maple Cafe",
        note: "",
        occurredOn: "2026-10-25",
        categoryId: f.category,
        payerId: f.am,
        refundOf: null,
        settlement: true,
        splitMethod: "equal",
        participants: [],
        reason: "",
        ...over,
      },
      personalShare: { enabled },
      movePersonalId,
      mutationId: randomUUID(),
      revision: (await snapshot(f.a, f.g)).group.revision,
    });
  const rows = (userId: string) =>
    getDb().select().from(transactions).where(eq(transactions.userId, userId));
  const entries = () => getDb().select().from(groupEntries).where(eq(groupEntries.groupId, f.g));

  it("swaps the purchase for the share, keeps private details and tells the group nothing", async () => {
    const id = await purchase({ excludeFromBudget: true });
    await mutateGroup(f.a, f.g, await request(id, true));
    const mine = await rows(f.a);
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({
      amountCents: -1000,
      source: "group",
      note: "Private note",
      excludeFromBudget: true,
    });
    expect(await entries()).toMatchObject([{ amountCents: -2000, payerId: f.am, note: "" }]);
    const log = await getDb().select().from(groupActivity).where(eq(groupActivity.groupId, f.g));
    expect(JSON.stringify(log)).not.toMatch(new RegExp(`Private note|${id}`));
    expect(JSON.stringify(await rows(f.b))).not.toContain("Private note");
  });

  it("dismisses the bank record, so the purchase is never added back", async () => {
    const id = await purchase({ source: "bank" });
    const [account] = await getDb()
      .insert(accounts)
      .values({ userId: f.a, name: "Visa", type: "credit" })
      .returning();
    const [record] = await getDb()
      .insert(bankTransactions)
      .values({
        userId: f.a,
        accountId: account.id,
        plaidTransactionId: randomUUID(),
        merchant: "Maple Cafe",
        amountCents: -2000,
        occurredOn: "2026-10-25",
        state: "linked",
        createdLedgerRow: true,
        transactionId: id,
      })
      .returning();
    await mutateGroup(f.a, f.g, await request(id, false));
    expect(await rows(f.a)).toEqual([]);
    const [after] = await getDb()
      .select()
      .from(bankTransactions)
      .where(eq(bankTransactions.id, record.id));
    expect(after).toMatchObject({ state: "dismissed", transactionId: null });
  });

  it("repeats a retried save without moving twice, and refuses a second move", async () => {
    const id = await purchase();
    const sent = await request(id, true);
    const first = await mutateGroup(f.a, f.g, sent);
    expect(await mutateGroup(f.a, f.g, sent)).toEqual(first);
    await expect(mutateGroup(f.a, f.g, await request(id, true))).rejects.toMatchObject({
      status: 404,
    });
    expect(await entries()).toHaveLength(1);
    expect(await rows(f.a)).toHaveLength(1);
  });

  it("leaves Personal untouched when the group save fails", async () => {
    const id = await purchase();
    const bad = await request(id, true, { categoryId: randomUUID() });
    await expect(mutateGroup(f.a, f.g, bad)).rejects.toThrow("Choose an active group category.");
    expect(await rows(f.a)).toMatchObject([{ id, amountCents: -2000 }]);
    expect(await entries()).toEqual([]);
  });

  it("refuses another member's purchase, income and an existing share", async () => {
    const theirs = await purchase({ userId: f.b });
    const income = await purchase({ amountCents: 2000, kind: "income" });
    const transfer = await purchase({ kind: "transfer" });
    for (const id of [theirs, income, transfer])
      await expect(mutateGroup(f.a, f.g, await request(id, true))).rejects.toThrow();
    await mutateGroup(f.a, f.g, await request(await purchase(), true));
    const [link] = await getDb()
      .select()
      .from(transactionGroupLinks)
      .where(eq(transactionGroupLinks.userId, f.a));
    await expect(mutateGroup(f.a, f.g, await request(link.transactionId, true))).rejects.toThrow(
      "Only your own expenses",
    );
    expect(await entries()).toHaveLength(1);
    expect((await rows(f.b)).some((row) => row.id === theirs)).toBe(true);
  });
});
