// @vitest-environment node
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { closeDb, getDb } from "@/db";
import {
  accounts,
  bankTransactions,
  groupEntries,
  groupMembers,
  groupRepayments,
  groups,
  transactions,
  users,
} from "@/db/schema";
import { previewImport, persistResolvedRows } from "@/lib/import/run";
import type { DerivedRow } from "@/lib/import/types";
import { shiftCalendarDate } from "@/lib/calendar";
import { listGroupPurchases } from "./group-purchases";
import { answerCovered, answerReview, listReview } from "./review";

vi.mock("@/lib/import/ai-categorize", () => ({ categorizeMerchants: async () => new Map() }));

const url = process.env.GROUP_TEST_DATABASE_URL;
const today = new Date().toISOString().slice(0, 10);
const yesterday = shiftCalendarDate(today, -1);

describe.skipIf(!url)("Check these in isolated PostgreSQL", () => {
  let user: string, visa: string;

  beforeAll(async () => {
    if (!url || !/^\/sprout_groups_test_\d+$/.test(new URL(url).pathname))
      throw Error("Refusing non-test database");
    await closeDb();
    process.env.DATABASE_URL = url;
  });
  afterAll(closeDb);

  beforeEach(async () => {
    user = await person("Alex");
    [{ id: visa }] = await getDb()
      .insert(accounts)
      .values({ userId: user, name: "Visa", type: "credit" })
      .returning();
  });

  async function person(name: string) {
    const [row] = await getDb()
      .insert(users)
      .values({ name, email: `${randomUUID()}@example.test` })
      .returning();
    return row.id;
  }
  const typed = async (merchant: string, amountCents: number, over = {}) => {
    const [row] = await getDb()
      .insert(transactions)
      .values({
        userId: user,
        merchant,
        amountCents,
        occurredAt: new Date(`${yesterday}T12:00:00Z`),
        ...over,
      })
      .returning();
    return row.id;
  };
  const reported = async (over: Partial<typeof bankTransactions.$inferInsert> = {}) => {
    const [row] = await getDb()
      .insert(bankTransactions)
      .values({
        userId: user,
        accountId: visa,
        plaidTransactionId: randomUUID(),
        merchant: "Lakeside Grill",
        amountCents: -10000,
        occurredOn: today,
        state: "review",
        ...over,
      })
      .returning();
    return row.id;
  };
  /** Already added by sync. */
  const synced = async (amountCents = -10000) => {
    const transactionId = await typed("Lakeside Grill", amountCents, { source: "bank" });
    return reported({ amountCents, transactionId, createdLedgerRow: true, state: "linked" });
  };
  async function household() {
    const db = getDb();
    const [group] = await db.insert(groups).values({ name: "Maple House" }).returning();
    const member = async (userId: string, name: string, role: string) =>
      (
        await db.insert(groupMembers).values({ groupId: group.id, userId, name, role }).returning()
      )[0].id;
    const alex = await member(user, "Alex", "owner");
    const taylor = await member(await person("Taylor"), "Taylor", "member");
    const paid = (payerId: string, over = {}) =>
      db.insert(groupEntries).values({
        groupId: group.id,
        authorId: alex,
        payerId,
        kind: "expense",
        amountCents: -10000,
        merchant: "Costco",
        occurredOn: yesterday,
        ...over,
      });
    return { group: group.id, alex, taylor, paid };
  }
  const ledger = () =>
    getDb()
      .select()
      .from(transactions)
      .where(eq(transactions.userId, user))
      .orderBy(transactions.amountCents);
  const record = async (id: string) =>
    (await getDb().select().from(bankTransactions).where(eq(bankTransactions.id, id)))[0];

  it("shows what a purchase might be, and nobody else's", async () => {
    const entry = await typed("Dinner", -10000);
    await typed("Share", -10000, { source: "group" });
    const id = await reported();
    expect(await listReview(user)).toEqual([
      {
        id,
        question: "new",
        accountName: "Visa",
        merchant: "Lakeside Grill",
        amountCents: -10000,
        occurredOn: today,
        matches: [
          {
            id: entry,
            type: "entry",
            merchant: "Dinner",
            amountCents: -10000,
            occurredOn: yesterday,
            groupName: null,
          },
        ],
        clear: false,
      },
    ]);
    const other = await person("Taylor");
    expect(await listReview(other)).toEqual([]);
    await expect(answerReview(other, id, { action: "keep" })).rejects.toMatchObject({
      status: 409,
    });
  });

  it("links the same purchase and takes the bank's amount for a tip", async () => {
    const entry = await typed("Lakeside Grill", -9000, { note: "Birthday" });
    const id = await reported();
    await answerReview(user, id, { action: "same", transactionId: entry });
    expect(await ledger()).toMatchObject([{ id: entry, amountCents: -10000, note: "Birthday" }]);
    expect(await record(id)).toMatchObject({
      state: "linked",
      transactionId: entry,
      createdLedgerRow: false,
    });
    expect(await listReview(user)).toEqual([]);
  });

  it("refuses an entry it did not offer, and a second answer", async () => {
    await typed("Dinner", -10000);
    const unrelated = await typed("Rent", -90000);
    const id = await reported();
    await expect(
      answerReview(user, id, { action: "same", transactionId: unrelated }),
    ).rejects.toMatchObject({ status: 409 });
    await answerReview(user, id, { action: "keep" });
    await expect(answerReview(user, id, { action: "keep" })).rejects.toMatchObject({ status: 409 });
    expect(await ledger()).toHaveLength(3);
  });

  it("adds a kept purchase as sync would have", async () => {
    await typed("Dinner", -10000);
    const id = await reported();
    await answerReview(user, id, { action: "keep" });
    const added = (await ledger()).find((row) => row.source === "bank")!;
    const saved = await record(id);
    expect(added).toMatchObject({ merchant: "Lakeside Grill", kind: "expense", accountId: visa });
    expect(saved).toMatchObject({ state: "linked", createdLedgerRow: true });
    // Equal timestamps are what mark the row as not edited.
    expect(added.updatedAt).toEqual(saved.updatedAt);

    const refund = await reported({ amountCents: 2000 });
    await answerReview(user, refund, { action: "keep" });
    expect((await ledger()).at(-1)).toMatchObject({ amountCents: 2000, kind: "reimbursement" });
  });

  it("recognizes a group expense they paid, but not one someone else paid", async () => {
    const { paid, alex, taylor } = await household();
    await paid(taylor);
    const id = await reported();
    expect((await listReview(user))[0].matches).toEqual([]);
    await paid(alex);
    await paid(alex, { voidedAt: new Date() });
    expect((await listReview(user))[0].matches).toMatchObject([
      { type: "expense", merchant: "Costco", groupName: "Maple House" },
    ]);
    await answerReview(user, id, { action: "leaveOut" });
    expect(await ledger()).toEqual([]);
    expect(await record(id)).toMatchObject({ state: "dismissed", transactionId: null });
  });

  it("recognizes repayments in both directions", async () => {
    const { group, alex, taylor } = await household();
    const repay = (senderId: string, recipientId: string) =>
      getDb().insert(groupRepayments).values({
        groupId: group,
        senderId,
        recipientId,
        recordedBy: alex,
        amountCents: 5000,
        occurredOn: today,
      });
    await repay(alex, taylor);
    await reported({ amountCents: -5000 });
    await reported({ amountCents: 5000 });
    const matched = async () =>
      (await listReview(user))
        .filter((item) => item.matches.length)
        .map((item) => [item.amountCents, item.matches[0].merchant]);
    expect(await matched()).toEqual([[-5000, "Taylor"]]);
    await repay(taylor, alex);
    expect(await matched()).toHaveLength(2);
  });

  it("asks when the group expense is recorded after the bank's copy arrived", async () => {
    const id = await synced();
    expect(await listReview(user)).toEqual([]);
    const { paid, alex } = await household();
    await paid(alex);
    expect(await listReview(user)).toMatchObject([{ id, question: "group" }]);
    await answerReview(user, id, { action: "leaveOut" });
    expect(await ledger()).toEqual([]);
    expect(await record(id)).toMatchObject({ state: "dismissed" });

    const both = await synced();
    await answerReview(user, both, { action: "keep" });
    expect(await ledger()).toHaveLength(1);
    expect(await listReview(user)).toEqual([]);
  });

  it("answers several clear group expenses, keeping any that changed", async () => {
    const { paid, alex } = await household();
    const spent = async (merchant: string, amountCents: number, inPersonal = false) => {
      await paid(alex, { merchant, amountCents });
      const own = inPersonal && {
        transactionId: await typed(merchant, amountCents, { source: "bank" }),
        createdLedgerRow: true,
        state: "linked" as const,
      };
      return reported({ merchant, amountCents, ...own });
    };
    const cafe = await spent("Maple Cafe", -2000, true);
    const market = await spent("Maple Market", -4310);
    const fuel = await spent("Corner Fuel", -5200, true);
    const listed = await listReview(user);
    expect(listed.map((item) => item.clear)).toEqual([true, true, true]);
    const covered = listed.map(({ id, matches }) => ({ id, matchId: matches[0].id }));

    // Deleted from the group after the list was shown.
    await getDb()
      .update(groupEntries)
      .set({ voidedAt: new Date() })
      .where(eq(groupEntries.id, covered.find(({ id }) => id === market)!.matchId));
    expect(await answerCovered(await person("Taylor"), covered)).toEqual({ failed: 3 });
    expect(await answerCovered(user, covered)).toEqual({ failed: 1 });
    expect(await ledger()).toEqual([]);
    expect((await record(cafe)).state).toBe("dismissed");
    expect((await record(fuel)).state).toBe("dismissed");
    expect((await record(market)).state).toBe("review");
  });

  it("is not clear once another purchase has used up the group expense", async () => {
    const { paid, alex } = await household();
    await paid(alex, { merchant: "Lakeside Grill" });
    const first = await synced();
    expect((await listReview(user))[0].clear).toBe(true);
    await answerReview(user, first, { action: "leaveOut" });
    await synced();
    expect(await listReview(user)).toMatchObject([{ question: "group", clear: false }]);
  });

  it("lists what a group holds instead of Personal, under that group's name", async () => {
    const { alex, taylor, paid } = await household();
    await paid(alex, { merchant: "Lakeside Grill" });
    // The amount was changed in the group after the move.
    await paid(alex, { merchant: "Corner Market", amountCents: -4500 });
    // Paid by someone else, voided, or with no group record at all.
    await paid(taylor, { merchant: "City Lot", amountCents: -700 });
    await paid(alex, { merchant: "Main St Fuel", amountCents: -800, voidedAt: new Date() });
    const dismissed = (merchant: string, amountCents: number) =>
      reported({ merchant, amountCents, state: "dismissed" });
    const grill = await dismissed("Lakeside Grill", -10000);
    const market = await dismissed("Corner Market", -5000);
    await dismissed("City Lot", -700);
    await dismissed("Main St Fuel", -800);
    await dismissed("Noodle Bar", -900);
    // Still in Personal, or not answered yet.
    await synced();
    await reported();
    const items = await listGroupPurchases(user);
    expect(items.map(({ id }) => id).sort()).toEqual([grill, market].sort());
    expect(items.find(({ id }) => id === grill)).toEqual({
      id: grill,
      accountId: visa,
      merchant: "Lakeside Grill",
      amountCents: -10000,
      occurredOn: today,
      groupName: "Maple House",
    });
    expect(await listGroupPurchases(await person("Robin"))).toEqual([]);
  });

  it("does not ask again about an amount they already cut to their share", async () => {
    const id = await synced();
    const { paid, alex } = await household();
    await paid(alex);
    await getDb()
      .update(transactions)
      .set({ amountCents: -5000 })
      .where(eq(transactions.id, (await record(id)).transactionId!));
    expect(await listReview(user)).toEqual([]);
  });

  it("settles a purchase the bank removed", async () => {
    const removed = async () => {
      const id = await synced();
      await getDb()
        .update(bankTransactions)
        .set({ state: "review" })
        .where(eq(bankTransactions.id, id));
      return id;
    };
    const kept = await removed();
    expect(await listReview(user)).toMatchObject([{ id: kept, question: "removed", matches: [] }]);
    await answerReview(user, kept, { action: "keep" });
    expect([await record(kept), (await ledger()).length]).toEqual([undefined, 1]);

    const dropped = await removed();
    await answerReview(user, dropped, { action: "leaveOut" });
    expect([await record(dropped), (await ledger()).length]).toEqual([undefined, 1]);

    // They deleted it themselves before answering.
    await removed();
    await getDb().delete(transactions).where(eq(transactions.userId, user));
    expect(await listReview(user)).toEqual([]);
  });

  it("does not import a statement's copy of what the bank already reported", async () => {
    await synced();
    await reported({ state: "dismissed", merchant: "Costco", amountCents: -4200 });
    const csv = `Date,Description,Amount\n${today},LAKESIDE GRILL 0042,-100.00\n${today},COSTCO,-42.00\n${today},Bakery,-6.00\n`;
    const mapping = {
      name: "Bank",
      date: { column: "Date" },
      merchant: { column: "Description" },
      amount: { mode: "signed" as const, column: "Amount" },
    };
    const { rows } = await previewImport(user, csv, mapping, {});
    expect(rows.map((row) => row.duplicate)).toEqual([true, true, false]);
    const derived = rows.map((row) => ({
      row: { ...row, externalId: row.clientId, sourceIncome: null },
      categoryId: null,
      categorySource: null,
      incomeSourceId: null,
    })) as unknown as DerivedRow[];
    expect(await persistResolvedRows(user, derived)).toMatchObject({ imported: 1, reconciled: 2 });
  });
});
