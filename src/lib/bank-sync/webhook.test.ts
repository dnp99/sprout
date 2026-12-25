// @vitest-environment node
import { createHash } from "node:crypto";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PlaidError } from "./plaid";

const getWebhookKey = vi.hoisted(() => vi.fn());
vi.mock("./plaid-api", () => ({ getWebhookKey }));
import { verifyPlaidWebhook } from "./webhook";

const credentials = { clientId: "c", secret: "s", environment: "sandbox" } as const;
const body = '{\n  "webhook_type": "TRANSACTIONS"\n}';
type Pair = Awaited<ReturnType<typeof generateKeyPair>>;
let plaid: Pair, stranger: Pair;
let keyNumber = 0;
let kid: string;

beforeAll(async () => {
  plaid = await generateKeyPair("ES256", { extractable: true });
  stranger = await generateKeyPair("ES256");
});
beforeEach(async () => {
  kid = `key-${++keyNumber}`;
  const jwk = await exportJWK(plaid.publicKey);
  getWebhookKey.mockReset().mockResolvedValue({ ...jwk, alg: "ES256", expired_at: null });
});

const sign = (secondsAgo = 0, key: Pair["privateKey"] = plaid.privateKey, signed = body) =>
  new SignJWT({ request_body_sha256: createHash("sha256").update(signed).digest("hex") })
    .setProtectedHeader({ alg: "ES256", kid, typ: "JWT" })
    .setIssuedAt(Math.floor(Date.now() / 1000) - secondsAgo)
    .sign(key);
const verify = (signature: string | null, received = body) =>
  verifyPlaidWebhook(credentials, signature, received);

describe("verifyPlaidWebhook", () => {
  it("accepts Plaid's own webhook, fetching its key once", async () => {
    expect(await verify(await sign())).toBe(true);
    expect(await verify(await sign(60))).toBe(true);
    expect(getWebhookKey).toHaveBeenCalledOnce();
  });

  it("refuses a missing or unreadable signature", async () => {
    expect(await verify(null)).toBe(false);
    expect(await verify("nonsense")).toBe(false);
    expect(getWebhookKey).not.toHaveBeenCalled();
  });

  it("refuses an altered body, even in whitespace only", async () => {
    expect(await verify(await sign(), JSON.stringify(JSON.parse(body)))).toBe(false);
  });

  it("refuses someone else's signature, and an old one", async () => {
    expect(await verify(await sign(0, stranger.privateKey))).toBe(false);
    expect(await verify(await sign(301))).toBe(false);
  });

  it("refuses any other algorithm without asking Plaid", async () => {
    const weak = await new SignJWT({})
      .setProtectedHeader({ alg: "HS256", kid })
      .setIssuedAt()
      .sign(new TextEncoder().encode("a shared secret that is long enough"));
    expect(await verify(weak)).toBe(false);
    expect(getWebhookKey).not.toHaveBeenCalled();
  });

  it("refuses retired and unknown keys", async () => {
    getWebhookKey.mockResolvedValueOnce({
      ...(await exportJWK(plaid.publicKey)),
      expired_at: 1_700_000_000,
    });
    expect(await verify(await sign())).toBe(false);
    getWebhookKey.mockRejectedValueOnce(
      new PlaidError("/k", "INVALID_WEBHOOK_VERIFICATION_KEY_ID"),
    );
    expect(await verify(await sign())).toBe(false);
  });

  it("does not call it a forgery when Plaid cannot be reached", async () => {
    for (const code of ["NETWORK_ERROR", "INVALID_API_KEYS"]) {
      getWebhookKey.mockRejectedValueOnce(new PlaidError("/k", code));
      await expect(verify(await sign())).rejects.toThrow(code);
    }
  });
});
