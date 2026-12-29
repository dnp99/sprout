// @vitest-environment node
import { randomBytes, randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { closeDb, getDb } from "@/db";
import { accounts, bankConnections, merchantLogos, transactions, users } from "@/db/schema";
import { findLogos, readLogo } from "@/lib/merchant-logos/repository";
import { bankSyncConfig } from "./config";
import { syncConnection } from "./sync";
import { encryptToken } from "./token-crypto";

vi.mock("@/lib/feature-flags/repository", () => ({ hasFeature: async () => true }));
vi.mock("@/lib/import/ai-categorize", () => ({ categorizeMerchants: async () => new Map() }));

const url = process.env.GROUP_TEST_DATABASE_URL;
const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 7]);

describe.skipIf(!url)("store logos from bank purchases in isolated PostgreSQL", () => {
  let user: string, connection: string, plaidAccount: string;
  /** What each cursor returns; "" is the beginning. */
  let history: Record<string, object[]>;
  let cursors: string[], downloads: string[], broken: boolean;
  // Unique per run: the list is shared by everyone, so it isn't emptied here.
  let store: string;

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
    store = `Maple ${randomUUID().replace(/[^a-f]/g, "")}${randomBytes(6).toString("hex").replace(/\d/g, "x")}`;
    [history, cursors, downloads, broken] = [{}, [], [], false];
    vi.stubGlobal("fetch", async (input: string, init: RequestInit) => {
      if (new URL(input).hostname === "logos.plaid.com") {
        downloads.push(input);
        return broken ? new Response(null, { status: 500 }) : new Response(new Uint8Array(png));
      }
      const cursor = JSON.parse(String(init.body)).cursor ?? "";
      cursors.push(cursor);
      return Response.json({
        added: history[cursor] ?? [],
        modified: [],
        removed: [],
        has_more: false,
        next_cursor: "end",
      });
    });
    const db = getDb();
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
    plaidAccount = `chequing-${connection}`;
    await db.insert(accounts).values({
      userId: user,
      name: "Chequing",
      type: "depository",
      bankConnectionId: connection,
      plaidAccountId: plaidAccount,
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  const purchase = (name = store) => ({
    transaction_id: randomUUID(),
    account_id: plaidAccount,
    amount: 10,
    iso_currency_code: "CAD",
    date: "2026-12-05",
    authorized_date: null,
    name,
    merchant_name: name,
    logo_url: "https://logos.plaid.com/maple_1.png",
    pending: false,
    personal_finance_category: null,
  });
  const readAt = async () =>
    (await getDb().select().from(bankConnections).where(eq(bankConnections.id, connection)))[0]
      .logosReadAt;

  it("keeps a first sync's logos once, for any spelling and for good", async () => {
    history[""] = [purchase(), purchase()];
    expect(await syncConnection(connection)).toBe(true);
    expect(cursors).toEqual([""]);
    expect(downloads).toHaveLength(1);
    expect(await readAt()).not.toBeNull();

    const noted = `${store.toLowerCase()} (gift)`;
    const found = await findLogos([noted, "Nowhere In Particular"]);
    expect(Object.keys(found)).toEqual([noted]);
    expect(await readLogo(found[noted])).toEqual(png);
    expect(await readLogo(randomUUID())).toBeNull();

    // Known already, so nothing is downloaded or read again.
    history.end = [purchase()];
    await syncConnection(connection);
    expect(cursors).toEqual(["", "end"]);
    expect(downloads).toHaveLength(1);

    // It says nothing about the person, so it outlives them.
    await getDb().delete(users).where(eq(users.id, user));
    expect(await findLogos([store])).toHaveProperty([store]);
  });

  it("reads the history of a bank connected earlier once, adding no purchases from it", async () => {
    await getDb()
      .update(bankConnections)
      .set({ cursor: "end" })
      .where(eq(bankConnections.id, connection));
    history[""] = [purchase()];
    expect(await syncConnection(connection)).toBe(true);
    expect(cursors).toEqual(["end", ""]);
    expect(await findLogos([store])).toHaveProperty([store]);
    expect(
      await getDb().select().from(transactions).where(eq(transactions.userId, user)),
    ).toHaveLength(0);
    await syncConnection(connection);
    expect(cursors).toEqual(["end", "", "end"]);
  });

  it("saves the purchases when a logo can't be had", async () => {
    broken = true;
    history[""] = [purchase()];
    expect(await syncConnection(connection)).toBe(true);
    expect(
      await getDb().select().from(transactions).where(eq(transactions.userId, user)),
    ).toHaveLength(1);
    expect(await findLogos([store])).toEqual({});
    expect(await getDb().$count(merchantLogos, eq(merchantLogos.merchantKey, store))).toBe(0);
  });
});
