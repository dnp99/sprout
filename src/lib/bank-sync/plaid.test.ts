// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { PlaidError, plaidRequest } from "./plaid";

const credentials = {
  clientId: "client",
  secret: "very-secret",
  environment: "sandbox",
} as const;

function respond(reply: () => Promise<Response>) {
  const mock = vi.fn<typeof fetch>(reply);
  vi.stubGlobal("fetch", mock);
  return mock;
}
const failure = () =>
  plaidRequest(credentials, "/item/get", { access_token: "access-token" }).then(
    () => null,
    (error: unknown) => error,
  );
afterEach(() => vi.unstubAllGlobals());

describe("plaidRequest", () => {
  it("sends credentials as headers to the chosen environment", async () => {
    const mock = respond(async () => Response.json({ item: { item_id: "item" } }));
    await expect(plaidRequest(credentials, "/item/get", { a: 1 })).resolves.toEqual({
      item: { item_id: "item" },
    });
    const [url, init] = mock.mock.calls[0];
    expect(url).toBe("https://sandbox.plaid.com/item/get");
    expect(init?.headers).toMatchObject({
      "plaid-client-id": "client",
      "plaid-secret": "very-secret",
    });
    expect(init?.body).toBe('{"a":1}');
  });

  it("reports Plaid's codes without the secret or access token", async () => {
    respond(async () =>
      Response.json(
        { error_code: "ITEM_LOGIN_REQUIRED", error_type: "ITEM_ERROR", request_id: "req" },
        { status: 400 },
      ),
    );
    const error = await failure();
    expect(error).toBeInstanceOf(PlaidError);
    expect(error).toMatchObject({
      code: "ITEM_LOGIN_REQUIRED",
      type: "ITEM_ERROR",
      status: 400,
      requestId: "req",
    });
    const logged = JSON.stringify(error) + String(error) + String((error as Error).stack);
    expect(logged).not.toMatch(/very-secret|access-token/);
  });

  it("names network and unreadable responses", async () => {
    respond(async () => Promise.reject(new Error("offline")));
    expect(await failure()).toMatchObject({ code: "NETWORK_ERROR" });
    respond(async () => new Response("<html>", { status: 502 }));
    expect(await failure()).toMatchObject({ code: "INVALID_RESPONSE", status: 502 });
  });
});
