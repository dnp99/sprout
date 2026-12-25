// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const work = vi.hoisted(() => [] as (() => unknown)[]);
vi.mock("next/server", async (original) => ({
  ...(await original<typeof import("next/server")>()),
  after: (task: () => unknown) => work.push(task),
}));
vi.mock("@/lib/bank-sync/config", () => ({ bankSyncConfig: vi.fn() }));
vi.mock("@/lib/bank-sync/webhook", () => ({ verifyPlaidWebhook: vi.fn() }));
vi.mock("@/lib/bank-sync/reconnect", () => ({ markExpiring: vi.fn() }));
vi.mock("@/lib/bank-sync/sync", () => ({ claimSync: vi.fn(), runSync: vi.fn() }));
vi.mock("@/lib/notifications/delivery", () => ({ dispatchNotifications: vi.fn() }));

import { bankSyncConfig } from "@/lib/bank-sync/config";
import { claimSync, runSync } from "@/lib/bank-sync/sync";
import { markExpiring } from "@/lib/bank-sync/reconnect";
import { verifyPlaidWebhook } from "@/lib/bank-sync/webhook";
import { dispatchNotifications } from "@/lib/notifications/delivery";
import { POST } from "./route";

const news = {
  webhook_type: "TRANSACTIONS",
  webhook_code: "SYNC_UPDATES_AVAILABLE",
  item_id: "item",
};
const send = (body: unknown = news) =>
  POST(
    new Request("http://test/api", {
      method: "POST",
      body: JSON.stringify(body, null, 2),
      headers: { "plaid-verification": "signed" },
    }),
  );
const claim = { connection: { id: "c1" } };

beforeEach(() => {
  vi.clearAllMocks();
  work.length = 0;
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(bankSyncConfig).mockReturnValue({ plaid: {} } as never);
  vi.mocked(verifyPlaidWebhook).mockResolvedValue(true);
  vi.mocked(claimSync).mockResolvedValue(claim as never);
});

describe("Plaid webhook", () => {
  it("answers first and syncs afterwards", async () => {
    expect((await send()).status).toBe(200);
    expect(vi.mocked(verifyPlaidWebhook).mock.calls[0].slice(1)).toEqual([
      "signed",
      JSON.stringify(news, null, 2),
    ]);
    expect(claimSync).toHaveBeenCalledWith({ itemId: "item" });
    expect(runSync).not.toHaveBeenCalled();
    await work[0]();
    expect(runSync).toHaveBeenCalledWith(claim);
  });

  it("sends alerts only after a sync that worked, and survives failing to", async () => {
    vi.mocked(dispatchNotifications).mockRejectedValue(new Error("offline"));
    for (const worked of [false, true]) {
      vi.mocked(runSync).mockResolvedValueOnce(worked);
      await send();
      await work.pop()!();
      expect(dispatchNotifications).toHaveBeenCalledTimes(worked ? 1 : 0);
    }
  });

  it.each(["ERROR", "LOGIN_REPAIRED"])("checks the sign-in by syncing on %s", async (code) => {
    await send({ webhook_type: "ITEM", webhook_code: code, item_id: "item" });
    await work[0]();
    expect(runSync).toHaveBeenCalledWith(claim);
    expect(markExpiring).not.toHaveBeenCalled();
  });

  it.each(["PENDING_DISCONNECT", "PENDING_EXPIRATION"])(
    "notes a sign-in ending: %s",
    async (code) => {
      const event = { webhook_type: "ITEM", webhook_code: code, item_id: "item" };
      expect((await send(event)).status).toBe(200);
      expect(markExpiring).toHaveBeenCalledWith("item");
      expect(claimSync).not.toHaveBeenCalled();
      vi.mocked(verifyPlaidWebhook).mockResolvedValueOnce(false);
      await send(event);
      expect(markExpiring).toHaveBeenCalledOnce();
    },
  );

  it("refuses forgeries, and everything when bank sync is not set up", async () => {
    vi.mocked(verifyPlaidWebhook).mockResolvedValueOnce(false);
    expect((await send()).status).toBe(403);
    vi.mocked(bankSyncConfig).mockReturnValue(null);
    expect((await send()).status).toBe(403);
    expect(claimSync).not.toHaveBeenCalled();
  });

  it("accepts other events and unknown banks without doing anything", async () => {
    expect((await send({ ...news, webhook_code: "DEFAULT_UPDATE" })).status).toBe(200);
    expect((await send({ ...news, item_id: 5 })).status).toBe(200);
    expect(claimSync).not.toHaveBeenCalled();
    vi.mocked(claimSync).mockResolvedValue(null);
    expect((await send()).status).toBe(200);
    expect(work).toEqual([]);
  });

  it("asks Plaid to try again during another sync or a failure", async () => {
    vi.mocked(claimSync).mockResolvedValueOnce("busy");
    const busy = await send();
    expect([busy.status, busy.headers.get("retry-after")]).toEqual([503, "60"]);
    vi.mocked(verifyPlaidWebhook).mockRejectedValueOnce(new Error("secret detail"));
    expect((await send()).status).toBe(500);
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("secret detail");
  });
});
