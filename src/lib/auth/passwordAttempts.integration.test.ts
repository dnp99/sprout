import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { eq, sql } from "drizzle-orm";
import { closeDb, getDb } from "@/db";
import { passwordAttempts, users } from "@/db/schema";
import { POST as login } from "@/app/api/auth/login/route";
import { hashPassword } from "./password";
import {
  clearPasswordAttempts,
  limitPasswordCheck,
  loginAccount,
  MAX_ACCOUNT_ATTEMPTS,
  MAX_IP_ATTEMPTS,
  type PasswordCheck,
} from "./passwordAttempts";
import { verifyUserPassword } from "./reauth";

vi.mock("@/lib/auth/cookies", () => ({ setSessionCookie: vi.fn() }));
const url = process.env.GROUP_TEST_DATABASE_URL;

describe.skipIf(!url)("password limits in isolated PostgreSQL", () => {
  const email = "alex-attempts@example.test";
  const password = "maple-house-1";
  let id = "";
  beforeAll(async () => {
    if (!url || !/^\/sprout_groups_test_\d+$/.test(new URL(url).pathname))
      throw Error("Refusing non-test database");
    await closeDb();
    process.env.DATABASE_URL = url;
    const passwordHash = await hashPassword(password);
    [{ id }] = await getDb()
      .insert(users)
      .values({ name: "Alex", email, passwordHash })
      .returning({ id: users.id });
  });
  beforeEach(async () => {
    await getDb().delete(passwordAttempts);
  });
  afterAll(async () => {
    await closeDb();
  });
  const signIn = (secret: string, ip = "192.0.2.1", address = email) =>
    login(
      new Request("http://test/api/auth/login", {
        method: "POST",
        headers: { "x-forwarded-for": ip },
        body: JSON.stringify({ email: address, password: secret }),
      }),
    );
  const guess = (account: string, ip: string, result: PasswordCheck = "wrong") =>
    limitPasswordCheck(loginAccount(account), ip, async () => result);
  const stored = async () => (await getDb().select().from(passwordAttempts)).length;

  it("blocks the sixth try even with the right password, only for that connection", async () => {
    for (let i = 0; i < 5; i++) expect((await signIn("wrong-guess")).status).toBe(401);
    const blocked = await signIn(password);
    expect(blocked.status).toBe(429);
    const wait = Number(blocked.headers.get("Retry-After"));
    expect(wait).toBeGreaterThan(800);
    expect(wait).toBeLessThanOrEqual(900);
    expect(await stored()).toBe(5);
    expect((await signIn(password, "192.0.2.2")).status).toBe(200);
    // The owner's success elsewhere doesn't refill the guesser's tries.
    expect((await signIn(password)).status).toBe(429);
  });

  it("treats unknown emails the same and clears typos after a success", async () => {
    for (let i = 0; i < 5; i++)
      expect((await signIn("wrong-guess", "192.0.2.3", "taylor@example.test")).status).toBe(401);
    expect((await signIn("wrong-guess", "192.0.2.3", "taylor@example.test")).status).toBe(429);
    for (let round = 0; round < 2; round++) {
      for (let i = 0; i < 4; i++) expect((await signIn("wrong-guess")).status).toBe(401);
      expect((await signIn(password)).status).toBe(200);
    }
  });

  it("does not let parallel guesses slip past the limit", async () => {
    const results = await Promise.all(
      Array.from({ length: 20 }, () => guess("burst@example.test", "192.0.2.4")),
    );
    expect(results.filter((r) => "result" in r)).toHaveLength(5);
  });

  it("limits one connection across accounts and one account across connections", async () => {
    for (let i = 0; i < MAX_IP_ATTEMPTS; i++) await guess(`person${i}@example.test`, "192.0.2.5");
    expect(await guess("another@example.test", "192.0.2.5")).toHaveProperty("retryAfterSeconds");
    for (let i = 0; i < MAX_ACCOUNT_ATTEMPTS; i++) await guess(email, `198.51.100.${i}`);
    expect((await signIn(password, "203.0.113.9")).status).toBe(429);
    // Settings stays usable, and a reset by email lets the owner back in.
    expect(await verifyUserPassword(id, password, "203.0.113.9")).toEqual({ ok: true });
    await clearPasswordAttempts({ id, email });
    expect((await signIn(password, "203.0.113.9")).status).toBe(200);
  }, 120_000);

  it("limits Settings checks and ignores accounts without a password", async () => {
    for (let i = 0; i < 5; i++)
      expect(await verifyUserPassword(id, "wrong-guess", "192.0.2.6")).toMatchObject({
        reason: "wrong_password",
      });
    expect(await verifyUserPassword(id, password, "192.0.2.6")).toMatchObject({
      reason: "too_many",
    });
    const before = await stored();
    await getDb().update(users).set({ passwordHash: null }).where(eq(users.id, id));
    expect(await verifyUserPassword(id, "anything", "192.0.2.7")).toEqual({
      ok: false,
      reason: "no_password",
    });
    expect(await stored()).toBe(before);
    await getDb()
      .update(users)
      .set({ passwordHash: await hashPassword(password) })
      .where(eq(users.id, id));
  });

  it("allows tries again after the window and removes expired rows", async () => {
    for (let i = 0; i < 5; i++) await guess("later@example.test", "192.0.2.8");
    await getDb()
      .update(passwordAttempts)
      .set({ createdAt: sql`now() - interval '16 minutes'` });
    expect(await guess("later@example.test", "192.0.2.8")).toEqual({ result: "wrong" });
    expect(await stored()).toBe(1);
  });
});
