// @vitest-environment node
import { randomBytes } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bankSyncFor } from "./access";
import { bankSyncConfig } from "./config";

const hasFeature = vi.hoisted(() => vi.fn<(flag: string, userId: string) => Promise<boolean>>());
vi.mock("@/lib/feature-flags/repository", () => ({ hasFeature }));

beforeEach(() => {
  hasFeature.mockImplementation(async (flag, userId) => flag === "bank_sync" && userId === "alex");
  vi.stubEnv("PLAID_CLIENT_ID", "client");
  vi.stubEnv("PLAID_SECRET", "secret");
  vi.stubEnv("PLAID_ENV", "sandbox");
  vi.stubEnv("BANK_TOKEN_KEYS", `1:${randomBytes(32).toString("base64")}`);
});
afterEach(() => vi.unstubAllEnvs());

describe("bank sync access", () => {
  it("follows the bank_sync flag for each person", async () => {
    expect((await bankSyncFor("alex"))?.plaid.environment).toBe("sandbox");
    expect(await bankSyncFor("taylor")).toBeNull();
  });

  it.each(["PLAID_CLIENT_ID", "PLAID_SECRET", "PLAID_ENV", "BANK_TOKEN_KEYS"])(
    "is off without %s even when the flag is on",
    async (name) => {
      vi.stubEnv(name, "");
      expect(await bankSyncFor("alex")).toBeNull();
    },
  );
});

describe("bank sync configuration", () => {
  it("rejects an unknown Plaid environment", () => {
    vi.stubEnv("PLAID_ENV", "development");
    expect(() => bankSyncConfig()).toThrow("PLAID_ENV");
  });

  it("keeps real bank connections out of local development", () => {
    vi.stubEnv("PLAID_ENV", "production");
    vi.stubEnv("NODE_ENV", "development");
    expect(() => bankSyncConfig()).toThrow("sandbox");
    vi.stubEnv("NODE_ENV", "production");
    expect(bankSyncConfig()?.plaid.environment).toBe("production");
  });

  it("accepts only public HTTPS addresses for webhooks", () => {
    expect(bankSyncConfig()?.webhookUrl).toBeNull();
    vi.stubEnv("PLAID_WEBHOOK_URL", "https://sprout.example/api/bank-sync/webhook");
    expect(bankSyncConfig()?.webhookUrl).toContain("/webhook");
    vi.stubEnv("PLAID_WEBHOOK_URL", "http://localhost:3000/api/bank-sync/webhook");
    expect(() => bankSyncConfig()).toThrow("PLAID_WEBHOOK_URL");
  });
});
