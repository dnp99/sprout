import { afterEach, expect, it, vi } from "vitest";
import { downloadLogo, isPlaidLogo } from "./download";

const url = "https://plaid-merchant-logos.plaid.com/maple_1.png";
const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]);
const reply = (body: Buffer, init?: ResponseInit) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(new Uint8Array(body), init)),
  );
const signal = new AbortController().signal;
afterEach(() => vi.unstubAllGlobals());

it("only fetches from Plaid", async () => {
  expect(isPlaidLogo(url)).toBe(true);
  for (const other of [
    "http://plaid-merchant-logos.plaid.com/a.png",
    "https://plaid.com.example.test/a.png",
    "https://exampleplaid.com/a.png",
    "https://logos.plaid.com:8443/a.png",
    "nonsense",
  ])
    expect(isPlaidLogo(other)).toBe(false);
  reply(png);
  expect(await downloadLogo("https://example.test/a.png", signal)).toBeNull();
  expect(fetch).not.toHaveBeenCalled();
});

it("keeps a PNG and nothing else", async () => {
  reply(png);
  expect(await downloadLogo(url, signal)).toBe(png.toString("base64"));
  reply(Buffer.from("<svg onload=alert(1)>"));
  expect(await downloadLogo(url, signal)).toBeNull();
  reply(png, { status: 404 });
  expect(await downloadLogo(url, signal)).toBeNull();
  reply(Buffer.concat([png, Buffer.alloc(200_000)]));
  expect(await downloadLogo(url, signal)).toBeNull();
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
  expect(await downloadLogo(url, signal)).toBeNull();
});
