// @vitest-environment node
import { randomBytes } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bankSyncFor } from "./access";
import { bankSyncConfig } from "./config";

const alex = "11111111-1111-4111-8111-11111111abcd";
const taylor = "22222222-2222-4222-8222-222222222222";

beforeEach(() => {
  vi.stubEnv("PLAID_CLIENT_ID", "client");
  vi.stubEnv("PLAID_SECRET", "secret");
  vi.stubEnv("PLAID_ENV", "sandbox");
  vi.stubEnv("BANK_TOKEN_KEYS", `1:${randomBytes(32).toString("base64")}`);
  vi.stubEnv("BANK_SYNC_BETA_USER_IDS", alex);
});
afterEach(() => vi.unstubAllEnvs());

describe("bank sync beta access", () => {
  it("allows only invited people", () => {
    vi.stubEnv("BANK_SYNC_BETA_USER_IDS", ` ${alex.toUpperCase()} ,`);
    expect(bankSyncFor(alex)?.plaid.environment).toBe("sandbox");
    expect(bankSyncFor(taylor)).toBeNull();
  });

  it("allows nobody when the list is empty or missing", () => {
    vi.stubEnv("BANK_SYNC_BETA_USER_IDS", " , ");
    expect(bankSyncFor(alex)).toBeNull();
    expect(bankSyncFor("")).toBeNull();
    vi.stubEnv("BANK_SYNC_BETA_USER_IDS", undefined);
    expect(bankSyncFor(alex)).toBeNull();
  });

  it.each(["PLAID_CLIENT_ID", "PLAID_SECRET", "PLAID_ENV", "BANK_TOKEN_KEYS"])(
    "is off for everyone without %s",
    (name) => {
      vi.stubEnv(name, "");
      expect(bankSyncFor(alex)).toBeNull();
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
});
