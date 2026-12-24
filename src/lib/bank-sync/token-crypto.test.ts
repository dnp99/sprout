// @vitest-environment node
import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { decryptToken, encryptToken, parseTokenKeys } from "./token-crypto";

const first = randomBytes(32).toString("base64");
const second = randomBytes(32).toString("base64");
const token = "access-sandbox-example";

describe("bank token encryption", () => {
  it("round-trips without storing the token in the clear", () => {
    const keys = parseTokenKeys(`1:${first}`);
    const stored = encryptToken(token, keys);
    expect(Buffer.from(stored.accessTokenEncrypted, "base64").toString()).not.toContain(token);
    expect(decryptToken(stored, keys)).toBe(token);
  });

  it("gives a different value each time", () => {
    const keys = parseTokenKeys(`1:${first}`);
    expect(encryptToken(token, keys)).not.toEqual(encryptToken(token, keys));
  });

  it("encrypts with the newest key and still reads older tokens", () => {
    const old = encryptToken(token, parseTokenKeys(`1:${first}`));
    const rotated = parseTokenKeys(`2:${second}, 1:${first}`);
    expect(encryptToken(token, rotated).keyVersion).toBe(2);
    expect(decryptToken(old, rotated)).toBe(token);
  });

  it("refuses altered values, wrong keys and retired versions", () => {
    const keys = parseTokenKeys(`1:${first}`);
    const stored = encryptToken(token, keys);
    const bytes = Buffer.from(stored.accessTokenEncrypted, "base64");
    bytes[bytes.length - 1] ^= 1;
    const altered = { ...stored, accessTokenEncrypted: bytes.toString("base64") };
    expect(() => decryptToken(altered, keys)).toThrow();
    expect(() => decryptToken({ ...stored, accessTokenEncrypted: "AAAA" }, keys)).toThrow(
      "malformed",
    );
    expect(() => decryptToken(stored, parseTokenKeys(`1:${second}`))).toThrow();
    expect(() => decryptToken(stored, parseTokenKeys(`2:${second}`))).toThrow("version 1");
  });

  it.each(["", first, "1:c2hvcnQ=", `0:${first}`, `1:${first},`, `1:${first},1:${second}`])(
    "rejects a malformed key list without repeating it",
    (raw) => {
      let message = "";
      try {
        parseTokenKeys(raw);
      } catch (error) {
        message = (error as Error).message;
      }
      expect(message).toContain("BANK_TOKEN_KEYS");
      expect(message).not.toContain(first);
    },
  );
});
