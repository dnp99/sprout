import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { closeDb, getDb } from "@/db";
import { groupEntries, groups, transactionGroupLinks, transactions, users } from "@/db/schema";
import { fixture, mutate, snapshot } from "@/lib/groups/integration-fixtures";
import type { GroupOperation } from "@/lib/groups/validation";
import { removeLinkedShares, savePersonalPrefs } from "./repository";
import { LockedGroupShareError } from "./locked";
import { resyncDetachedCopies } from "./resync-detached";
import { updateTransaction } from "@/lib/transactions/repository";

const url = process.env.GROUP_TEST_DATABASE_URL;
type F = Awaited<ReturnType<typeof fixture>>;

const expense = (f: F, patch: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) =>
  ({
    type: "entry",
    entry: {
      kind: "expense",
      amountCents: 10000,
      merchant: "Costco",
      note: "",
      occurredOn: "2026-10-25",
      categoryId: f.category,
      payerId: f.am,
      refundOf: null,
      settlement: true,
      splitMethod: "equal",
      participants: [],
      reason: "",
      ...patch,
    },
    ...extra,
  }) as GroupOperation;

const copies = (userId: string) =>
  getDb()
    .select({ txn: transactions, link: transactionGroupLinks })
    .from(transactionGroupLinks)
    .innerJoin(transactions, eq(transactions.id, transactionGroupLinks.transactionId))
    .where(eq(transactionGroupLinks.userId, userId));

// A separate, explicitly named test database is mandatory; ordinary npm test skips this suite.
describe.skipIf(!url)("group share to Personal (plan 036) on isolated PostgreSQL", () => {
  beforeAll(async () => {
    if (!url || !/^\/sprout_groups_test_\d+$/.test(new URL(url).pathname))
      throw Error("Refusing non-test database");
    await closeDb();
    process.env.DATABASE_URL = url;
  });
  afterAll(async () => {
    await closeDb();
  });

  it("adds the author's share, auto-adds others per their own setting, and syncs edits", async () => {
    const f = await fixture();
    const saved = (await mutate(
      f.a,
      f.g,
      expense(f, {}, { personalShare: { enabled: true } }),
    )) as { id: string; personalShare: { action: string; amountCents: number } };
    expect(saved.personalShare).toMatchObject({ action: "added", amountCents: -5000 });
    expect((await copies(f.a)).map((c) => c.txn.amountCents)).toEqual([-5000]);
    // Taylor's default setting adds their share of a record Alex wrote.
    const [theirs] = await copies(f.b);
    expect(theirs.txn.amountCents).toBe(-5000);
    expect(theirs.link.origin).toBe("others");

    const row = (await snapshot(f.a, f.g)).entries.find((e) => e.id === saved.id)!;
    await mutate(f.b, f.g, expense(f, { id: row.id, version: row.version, amountCents: 20000 }));
    expect((await copies(f.a))[0].txn.amountCents).toBe(-10000);
    expect((await copies(f.b))[0].txn.amountCents).toBe(-10000);
  });

  it("never writes another member's ledger when their setting is off", async () => {
    const f = await fixture();
    await savePersonalPrefs(f.b, f.g, {
      showOption: true,
      lastChecked: true,
      addFromOthers: false,
      defaultCategoryId: null,
    });
    await mutate(f.a, f.g, expense(f, {}, { personalShare: { enabled: false } }));
    expect(await copies(f.a)).toEqual([]);
    expect(await copies(f.b)).toEqual([]);
  });

  it("nets refunds, deletes on void and keeps the share read-only", async () => {
    const f = await fixture();
    const saved = (await mutate(
      f.a,
      f.g,
      expense(f, {}, { personalShare: { enabled: true } }),
    )) as { id: string };
    await mutate(f.a, f.g, expense(f, { kind: "refund", amountCents: 2000, refundOf: saved.id }));
    expect((await copies(f.a))[0].txn.amountCents).toBe(-4000);

    const [mine] = await copies(f.a);
    const edit = {
      merchant: mine.txn.merchant,
      amountCents: -4000,
      categoryId: null,
      incomeSourceId: null,
      kind: "expense",
      note: "Bulk run",
      excludeFromBudget: false,
    } as Parameters<typeof updateTransaction>[2];
    // Note and category stay editable; amount and date belong to the group.
    await updateTransaction(f.a, mine.txn.id, edit);
    expect((await copies(f.a))[0].txn.note).toBe("Bulk run");
    await expect(
      updateTransaction(f.a, mine.txn.id, { ...edit, amountCents: -3000 }),
    ).rejects.toBeInstanceOf(LockedGroupShareError);
    await expect(
      updateTransaction(f.a, mine.txn.id, { ...edit, occurredAt: "2026-10-01" }),
    ).rejects.toBeInstanceOf(LockedGroupShareError);

    // Copies hand-edited before the lock catch up with the group record.
    await getDb()
      .update(transactions)
      .set({ amountCents: -3000 })
      .where(eq(transactions.id, mine.txn.id));
    await getDb()
      .update(transactionGroupLinks)
      .set({ detachedAt: new Date() })
      .where(eq(transactionGroupLinks.transactionId, mine.txn.id));
    await resyncDetachedCopies();
    const [resynced] = await copies(f.a);
    expect(resynced.txn.amountCents).toBe(-4000);
    expect(resynced.txn.note).toBe("Bulk run");
    expect(resynced.link.detachedAt).toBeNull();

    const s = await snapshot(f.a, f.g);
    const refund = s.entries.find((e) => e.refundOf === saved.id)!;
    await mutate(f.a, f.g, { type: "void", id: refund.id, version: refund.version, reason: "x" });
    const original = (await snapshot(f.a, f.g)).entries.find((e) => e.id === saved.id)!;
    await mutate(f.a, f.g, {
      type: "void",
      id: original.id,
      version: original.version,
      reason: "x",
    });
    expect(await copies(f.a)).toEqual([]);
    expect(await copies(f.b)).toEqual([]);
  });

  it("rolls back the group save when a personal write fails", async () => {
    const f = await fixture();
    const before = (await snapshot(f.a, f.g)).totalEntries;
    await expect(
      mutate(
        f.a,
        f.g,
        expense(
          f,
          {},
          // Someone else's category id is refused, so nothing may be saved.
          { personalShare: { enabled: true, personalCategoryId: f.category } },
        ),
      ),
    ).rejects.toThrow();
    expect((await snapshot(f.a, f.g)).totalEntries).toBe(before);
    expect(await copies(f.b)).toEqual([]);
  });

  it("keeps personal rows on group deletion and group history on account deletion", async () => {
    const f = await fixture();
    await mutate(f.a, f.g, expense(f, {}, { personalShare: { enabled: true } }));
    await getDb().delete(users).where(eq(users.id, f.b));
    expect(
      await getDb().select().from(groupEntries).where(eq(groupEntries.groupId, f.g)),
    ).toHaveLength(1);
    await getDb().delete(groups).where(eq(groups.id, f.g));
    const [orphan] = await copies(f.a);
    expect(orphan.txn.amountCents).toBe(-5000);
    expect(orphan.link.groupId).toBeNull();
  });

  it("removes only the member's own linked shares", async () => {
    const f = await fixture();
    await mutate(f.a, f.g, expense(f, {}, { personalShare: { enabled: true } }));
    expect(await removeLinkedShares(f.a, f.g)).toEqual({ removed: 1 });
    expect(await copies(f.a)).toEqual([]);
    expect(
      await getDb()
        .select()
        .from(transactionGroupLinks)
        .where(and(eq(transactionGroupLinks.userId, f.b))),
    ).toHaveLength(1);
  });
});
