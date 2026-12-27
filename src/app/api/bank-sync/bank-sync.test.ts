// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const work = vi.hoisted(() => [] as (() => unknown)[]);
vi.mock("next/server", async (original) => ({
  ...(await original<typeof import("next/server")>()),
  after: (task: () => unknown) => work.push(task),
}));
vi.mock("@/lib/bank-sync/sync", () => ({ syncConnection: vi.fn() }));
vi.mock("@/lib/auth/currentUser", () => ({ getSessionUser: vi.fn() }));
vi.mock("@/lib/bank-sync/access", () => ({ bankSyncFor: vi.fn() }));
vi.mock("@/lib/bank-sync/plaid-api", () => ({ createLinkToken: vi.fn() }));
vi.mock("@/lib/bank-sync/connections", async () => {
  class BankSyncError extends Error {
    constructor(
      message: string,
      readonly status: number,
    ) {
      super(message);
    }
  }
  return {
    BankSyncError,
    listConnections: vi.fn(async () => []),
    startConnection: vi.fn(),
    disconnectBank: vi.fn(),
    accountOptions: vi.fn(),
    finishConnection: vi.fn(),
  };
});

vi.mock("@/lib/bank-sync/balances", () => ({ acceptBalances: vi.fn(async () => [] as string[]) }));
vi.mock("@/lib/bank-sync/pending", () => ({ listPending: vi.fn() }));
vi.mock("@/lib/bank-sync/reconnect", () => ({
  createReconnectToken: vi.fn(async () => "again"),
  finishReconnect: vi.fn(),
}));
vi.mock("@/lib/bank-sync/review", async (original) => ({
  parseAnswer: (await original<typeof import("@/lib/bank-sync/review")>()).parseAnswer,
  listReview: vi.fn(async () => []),
  answerReview: vi.fn(),
}));

import { acceptBalances } from "@/lib/bank-sync/balances";
import { POST as balances } from "./balances/route";
import { listPending } from "@/lib/bank-sync/pending";
import { GET as pending } from "./pending/route";
import { answerReview } from "@/lib/bank-sync/review";
import { createReconnectToken, finishReconnect } from "@/lib/bank-sync/reconnect";
import { POST as reconnect, PUT as reconnected } from "./connections/[id]/reconnect/route";
import { GET as review } from "./review/route";
import { POST as answer } from "./review/[id]/route";
import { getSessionUser } from "@/lib/auth/currentUser";
import { bankSyncFor } from "@/lib/bank-sync/access";
import { disconnectBank, finishConnection, startConnection } from "@/lib/bank-sync/connections";
import { PlaidError } from "@/lib/bank-sync/plaid";
import { createLinkToken } from "@/lib/bank-sync/plaid-api";
import { syncConnection } from "@/lib/bank-sync/sync";
import { GET as status } from "./route";
import { POST as linkToken } from "./link-token/route";
import { POST as connect } from "./connections/route";
import { DELETE as disconnect } from "./connections/[id]/route";
import { GET as options, POST as finish } from "./connections/[id]/accounts/route";

const id = "11111111-1111-4111-8111-111111111111";
const context = (value = id) => ({ params: Promise.resolve({ id: value }) });
const post = (body: unknown = {}) =>
  new Request("http://test/api", { method: "POST", body: JSON.stringify(body) });
const config = { plaid: {}, redirectUri: null };

beforeEach(() => {
  vi.clearAllMocks();
  work.length = 0;
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(getSessionUser).mockResolvedValue({ id: "alex" } as never);
  vi.mocked(bankSyncFor).mockResolvedValue(config as never);
});

const gated = () => [
  linkToken(post()),
  connect(post({ publicToken: "public" })),
  options(post(), context()),
  finish(post(), context()),
  reconnect(post(), context()),
  reconnected(post(), context()),
  balances(),
];

describe("bank sync routes", () => {
  it("require a signed-in person", async () => {
    vi.mocked(getSessionUser).mockResolvedValue(null);
    const all = await Promise.all([status(), disconnect(post(), context()), ...gated()]);
    expect(all.map((response) => response.status)).toEqual(Array(9).fill(401));
  });

  it("list pending purchases only while syncing can clear them", async () => {
    vi.mocked(listPending).mockResolvedValue([{ id }] as never);
    expect(await (await pending()).json()).toEqual({ items: [{ id }] });
    expect(listPending).toHaveBeenCalledWith("alex");
    vi.mocked(bankSyncFor).mockResolvedValue(null);
    expect(await (await pending()).json()).toEqual({ items: [] });
    vi.mocked(getSessionUser).mockResolvedValue(null);
    expect((await pending()).status).toBe(401);
  });

  it("hide connecting from people without the feature, but still let them leave", async () => {
    vi.mocked(bankSyncFor).mockResolvedValue(null);
    const all = await Promise.all(gated());
    expect(all.map((response) => response.status)).toEqual(Array(7).fill(404));
    expect(startConnection).not.toHaveBeenCalled();
    expect(finishConnection).not.toHaveBeenCalled();
    expect(finishReconnect).not.toHaveBeenCalled();
    expect(acceptBalances).not.toHaveBeenCalled();
    expect(await (await status()).json()).toEqual({ enabled: false, connections: [] });
    expect((await disconnect(post(), context())).status).toBe(200);
    expect(disconnectBank).toHaveBeenCalledWith("alex", id);
  });

  it("still lists banks when a setting is invalid", async () => {
    vi.mocked(bankSyncFor).mockRejectedValue(new Error("PLAID_ENV must be valid"));
    expect(await (await status()).json()).toMatchObject({ enabled: false });
  });

  it("refuse malformed ids and missing sign-ins", async () => {
    expect((await disconnect(post(), context("nope"))).status).toBe(404);
    expect((await connect(post({ publicToken: 5 }))).status).toBe(400);
    expect(disconnectBank).not.toHaveBeenCalled();
  });

  it("take a new bank's agreement to balances only when the app says so", async () => {
    await connect(post({ publicToken: "public", balances: true }));
    await connect(post({ publicToken: "public" }));
    await connect(post({ publicToken: "public", balances: "yes" }));
    expect(vi.mocked(startConnection).mock.calls.map((call) => call[3])).toEqual([
      true,
      false,
      false,
    ]);
  });

  it("sync the banks someone agreed to show balances for", async () => {
    vi.mocked(acceptBalances).mockResolvedValue([id]);
    expect((await balances()).status).toBe(200);
    expect(acceptBalances).toHaveBeenCalledWith("alex");
    expect(syncConnection).toHaveBeenCalledWith(id);
  });

  it("fetch transactions once the accounts are saved, and not before", async () => {
    vi.mocked(finishConnection).mockRejectedValueOnce(new Error("not saved"));
    await finish(post(), context());
    expect(work).toEqual([]);
    expect((await finish(post(), context())).status).toBe(200);
    await work[0]();
    expect(syncConnection).toHaveBeenCalledWith(id);
  });

  it("reconnect a bank, then fetch what was missed", async () => {
    expect(await (await reconnect(post({ locale: "fr-CA" }), context())).json()).toEqual({
      linkToken: "again",
    });
    expect(createReconnectToken).toHaveBeenCalledWith(config, "alex", id, "fr");
    vi.mocked(finishReconnect).mockRejectedValueOnce(
      new PlaidError("/accounts/get", "ITEM_LOGIN_REQUIRED"),
    );
    expect((await reconnected(post(), context())).status).toBe(502);
    expect(work).toEqual([]);
    expect((await reconnected(post(), context())).status).toBe(200);
    await work[0]();
    expect(syncConnection).toHaveBeenCalledWith(id);
  });

  it("take answers to Check these from their owner, even with the feature off", async () => {
    vi.mocked(bankSyncFor).mockResolvedValue(null);
    expect(await (await review()).json()).toEqual({ items: [] });
    expect((await answer(post({ action: "keep" }), context())).status).toBe(200);
    expect(answerReview).toHaveBeenCalledWith("alex", id, { action: "keep" });
    for (const body of [null, { action: "same" }, { action: "other" }])
      expect((await answer(post(body), context())).status).toBe(400);
    vi.mocked(getSessionUser).mockResolvedValue(null);
    expect((await review()).status).toBe(401);
    expect((await answer(post({ action: "keep" }), context())).status).toBe(401);
    expect(answerReview).toHaveBeenCalledOnce();
  });

  it("asks Plaid for French only for French speakers", async () => {
    await linkToken(post({ locale: "fr-CA" }));
    await linkToken(post({ locale: "zh-Hans" }));
    expect(vi.mocked(createLinkToken).mock.calls.map((call) => call[2])).toEqual(["fr", "en"]);
  });

  it("report Plaid failures, and never repeat database errors", async () => {
    vi.mocked(startConnection).mockRejectedValueOnce(new PlaidError("/x", "RATE_LIMIT_EXCEEDED"));
    const plaid = await connect(post({ publicToken: "public" }));
    expect([plaid.status, (await plaid.json()).code]).toEqual([502, "RATE_LIMIT_EXCEEDED"]);
    vi.mocked(startConnection).mockRejectedValueOnce(new Error("params: secret-token"));
    const other = await connect(post({ publicToken: "public" }));
    expect(other.status).toBe(500);
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("secret-token");
  });
});
