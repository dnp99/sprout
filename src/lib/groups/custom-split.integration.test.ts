import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { closeDb, getDb } from "@/db";
import { transactions } from "@/db/schema";
import { exportGroup } from "./export";
import { fixture, mutate, snapshot, entry } from "./integration-fixtures";
import type { CustomSplit, CustomSplitMethod } from "./dto";
import type { GroupOperation } from "./validation";

const url = process.env.GROUP_TEST_DATABASE_URL;
type Fixture = Awaited<ReturnType<typeof fixture>>;

describe.skipIf(!url)("custom splits in isolated PostgreSQL", () => {
  beforeAll(async () => {
    if (!url || !/^\/sprout_groups_test_\d+$/.test(new URL(url).pathname))
      throw Error("Refusing non-test database");
    await closeDb();
    process.env.DATABASE_URL = url;
  });
  afterAll(async () => {
    await closeDb();
  });
  const split = (f: Fixture, method: CustomSplitMethod, am: number, bm: number): CustomSplit => ({
    method,
    values: [
      { memberId: f.am, value: am },
      { memberId: f.bm, value: bm },
    ],
  });
  const row = async (f: Fixture, id: string) =>
    (await snapshot(f.a, f.g)).entries.find((e) => e.id === id)!;
  /** Edit as the second member, so every case also proves any member may do it. */
  async function edit(f: Fixture, id: string, patch: Record<string, unknown>) {
    const current = await row(f, id);
    await mutate(f.b, f.g, {
      type: "entry",
      entry: {
        id,
        version: current.version,
        kind: current.kind,
        amountCents: Math.abs(current.amountCents),
        merchant: current.merchant,
        note: current.note,
        occurredOn: current.occurredOn,
        categoryId: current.categoryId,
        payerId: current.payerId,
        refundOf: null,
        settlement: true,
        splitMethod: "equal",
        participants: [],
        reason: "",
        ...patch,
      },
    } as GroupOperation);
  }
  const calculate = async (f: Fixture, id: string) =>
    mutate(f.a, f.g, {
      type: "split",
      entries: [{ id, version: (await row(f, id)).version, decision: "include" }],
    });

  it("applies one record's split, survives edits, and returns to the category rule", async () => {
    const f = await fixture();
    const { id } = await entry(f, { customSplit: split(f, "percentage", 3000, 7000) });
    let saved = await row(f, id);
    expect(saved.customSplit?.method).toBe("percentage");
    expect(saved.splitResult?.snapshot.customMethod).toBe("percentage");
    expect((await snapshot(f.a, f.g)).balances[f.bm]).toBe(-8400);
    const other = await entry(f);
    expect((await row(f, other.id)).splitResult?.snapshot.shares.map((s) => s.amountCents)).toEqual(
      [6000, 6000],
    );

    // Omitting the field keeps it; the old debt waits for an explicit recalculation.
    await edit(f, id, { amountCents: 10000 });
    saved = await row(f, id);
    expect(saved.customSplit).toEqual(
      expect.objectContaining({ method: "percentage", values: expect.any(Array) }),
    );
    expect(saved.splitResult?.review).toBe("pending");
    expect((await snapshot(f.a, f.g)).balances[f.bm]).toBe(-8400 - 6000);
    await calculate(f, id);
    expect((await snapshot(f.a, f.g)).balances[f.bm]).toBe(-7000 - 6000);

    await edit(f, id, { customSplit: null });
    saved = await row(f, id);
    expect(saved.customSplit).toBeNull();
    expect(saved.splitResult?.review).toBe("pending");
    await calculate(f, id);
    expect((await snapshot(f.a, f.g)).balances[f.bm]).toBe(-5000 - 6000);
    expect((await row(f, id)).splitResult?.snapshot.customMethod).toBeUndefined();
  });

  it("lets any member name another payer; only who is owed changes, not the shares", async () => {
    const f = await fixture();
    // Recorded by the first member on behalf of the second.
    const { id } = await entry(f, {
      payerId: f.bm,
      customSplit: split(f, "shares", 1, 3),
    });
    const before = await snapshot(f.a, f.g);
    expect(before.entries[0]).toMatchObject({ payerId: f.bm, authorId: f.am });
    expect(before.balances[f.am]).toBe(-3000);
    const personal = async () =>
      (await getDb().select().from(transactions).where(eq(transactions.userId, f.b))).map(
        (t) => t.amountCents,
      );
    expect(await personal()).toEqual([-9000]);

    await edit(f, id, { payerId: f.am });
    expect((await row(f, id)).splitResult?.review).toBe("pending");
    await calculate(f, id);
    const after = await snapshot(f.a, f.g);
    expect(after.entries[0].splitResult?.snapshot.shares).toEqual(
      before.entries[0].splitResult?.snapshot.shares,
    );
    expect(after.balances[f.bm]).toBe(-9000);
    expect(await personal()).toEqual([-9000]);
  });

  it("rejects splits that can't be applied and leaves the record untouched", async () => {
    const f = await fixture(),
      other = await fixture();
    const { id } = await entry(f, { customSplit: split(f, "amount", 2000, 10000) }, false);
    for (const customSplit of [
      split(f, "percentage", 3000, 6000),
      split(f, "amount", 2000, 2000),
      split(f, "shares", 0, 0),
      { method: "shares", values: [{ memberId: other.am, value: 1 }] },
    ])
      await expect(edit(f, id, { customSplit })).rejects.toMatchObject({ status: 400 });
    // Dollar amounts can't silently follow a new total.
    await expect(edit(f, id, { amountCents: 13000 })).rejects.toThrow("add up");
    await expect(
      entry(f, { payerId: null, customSplit: split(f, "shares", 1, 1) }, false),
    ).rejects.toThrow("paid by a member");
    await expect(
      entry(f, { kind: "income", categoryId: null, customSplit: split(f, "shares", 1, 1) }, false),
    ).rejects.toThrow("paid by a member");
    expect(await row(f, id)).toMatchObject({ version: 0, amountCents: -12000 });
    await edit(f, id, { payerId: null, settlement: false });
    expect((await row(f, id)).customSplit).toBeNull();
  });

  it("splits refunds like their expense and exports the custom split", async () => {
    const f = await fixture();
    const original = await entry(f, { customSplit: split(f, "amount", 3000, 9000) });
    const refund = await entry(f, {
      kind: "refund",
      amountCents: 4000,
      refundOf: original.id,
      occurredOn: "2026-10-26",
    });
    const shares = (await row(f, refund.id)).splitResult?.snapshot.shares;
    expect(shares?.find((s) => s.memberId === f.am)?.amountCents).toBe(1000);
    expect(shares?.find((s) => s.memberId === f.bm)?.amountCents).toBe(3000);
    const csv = await exportGroup(f.a, f.g, { format: "audit" });
    expect(csv).toContain("Custom split");
    expect(csv).toContain('""method"":""amount""');
  });

  it("needs a corrected split once a named member has left", async () => {
    const f = await fixture();
    const { id } = await entry(f, { customSplit: split(f, "shares", 1, 2) }, false);
    await mutate(f.a, f.g, { type: "remove", id: f.bm });
    await expect(calculate(f, id)).rejects.toThrow("former member");
    const current = await row(f, id);
    const resave = (patch: Record<string, unknown>) =>
      entry(f, { id, version: current.version, ...patch }, false);
    // Notes stay editable; changing the split itself must name current members.
    await expect(resave({ customSplit: split(f, "shares", 1, 3) })).rejects.toThrow("current");
    await resave({ note: "Lunch", customSplit: undefined });
    await entry(f, { id, version: current.version + 1, customSplit: null }, false);
    await calculate(f, id);
    expect((await snapshot(f.a, f.g)).balances[f.am]).toBe(0);
  });
});
