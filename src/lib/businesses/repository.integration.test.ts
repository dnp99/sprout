import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeDb, getDb } from "@/db";
import { transactions } from "@/db/schema";
import { user } from "@/lib/groups/integration-fixtures";
import { createBusiness, deleteBusiness, listBusinesses, updateBusiness } from "./repository";

const url = process.env.GROUP_TEST_DATABASE_URL;
const input = (name: string) => ({ name, emoji: "💼", color: "#336699" });

describe.skipIf(!url)("businesses in isolated PostgreSQL", () => {
  beforeAll(async () => {
    if (!url || !/^\/sprout_groups_test_\d+$/.test(new URL(url).pathname))
      throw Error("Refusing non-test database");
    await closeDb();
    process.env.DATABASE_URL = url;
  });
  afterAll(closeDb);

  it("counts tagged transactions, keeps order after an edit and records after a delete", async () => {
    const userId = await user();
    const maple = await createBusiness(userId, input("Maple Studio"));
    const harbour = await createBusiness(userId, input("Harbour Studio"));
    const spend = { userId, merchant: "Rent", amountCents: -500, businessId: maple.id };
    await getDb()
      .insert(transactions)
      .values([
        { ...spend, occurredAt: new Date("2020-01-05T12:00:00Z") },
        { ...spend, occurredAt: new Date("2026-10-05T12:00:00Z"), excludeFromBudget: true },
      ]);
    await updateBusiness(userId, maple.id, input("Maple Design"));
    expect(await listBusinesses(userId)).toMatchObject([
      { name: "Maple Design", transactionCount: 2 },
      { id: harbour.id, transactionCount: 0 },
    ]);
    await deleteBusiness(userId, maple.id);
    const kept = await getDb().select().from(transactions).where(eq(transactions.userId, userId));
    expect(kept.map((row) => row.businessId)).toEqual([null, null]);
  });
});
