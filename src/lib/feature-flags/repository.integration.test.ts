// @vitest-environment node
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { closeDb, getDb } from "@/db";
import { featureFlags, featureFlagUsers, users } from "@/db/schema";
import { hasFeature } from "./repository";

const url = process.env.GROUP_TEST_DATABASE_URL;

describe.skipIf(!url)("feature flags in isolated PostgreSQL", () => {
  let alex: string;
  let taylor: string;

  beforeAll(async () => {
    if (!url || !/^\/sprout_groups_test_\d+$/.test(new URL(url).pathname))
      throw Error("Refusing non-test database");
    await closeDb();
    process.env.DATABASE_URL = url;
  });
  afterAll(closeDb);
  beforeEach(async () => {
    await getDb().delete(featureFlags);
    [alex, taylor] = await Promise.all([person("Alex"), person("Taylor")]);
  });

  async function person(name: string) {
    const [row] = await getDb()
      .insert(users)
      .values({ name, email: `${randomUUID()}@example.test` })
      .returning();
    return row.id;
  }
  async function flag(mode: string, invited: string[] = []) {
    await getDb().insert(featureFlags).values({ key: "bank_sync", mode });
    for (const userId of invited)
      await getDb().insert(featureFlagUsers).values({ flagKey: "bank_sync", userId });
  }
  const access = async () => [
    await hasFeature("bank_sync", alex),
    await hasFeature("bank_sync", taylor),
  ];

  it("is off without a row", async () => {
    expect(await access()).toEqual([false, false]);
  });

  it("follows the mode, ignoring invitations unless it is invited", async () => {
    await flag("off", [alex]);
    expect(await access()).toEqual([false, false]);
    await getDb().update(featureFlags).set({ mode: "invited" });
    expect(await access()).toEqual([true, false]);
    await getDb().update(featureFlags).set({ mode: "everyone" });
    expect(await access()).toEqual([true, true]);
  });

  it("does not share invitations between flags", async () => {
    await flag("invited");
    await getDb().insert(featureFlags).values({ key: "something_else", mode: "invited" });
    await getDb().insert(featureFlagUsers).values({ flagKey: "something_else", userId: alex });
    expect(await access()).toEqual([false, false]);
  });

  it("refuses a misspelled mode", async () => {
    await expect(flag("evryone")).rejects.toThrow();
  });

  it("drops an invitation with the person's account", async () => {
    await flag("invited", [alex, taylor]);
    await getDb().delete(users).where(eq(users.id, alex));
    const left = await getDb().select().from(featureFlagUsers);
    expect(left.map((row) => row.userId)).toEqual([taylor]);
  });
});
