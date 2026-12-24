import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * Encrypts Plaid access tokens at rest (plan 040). A token gives ongoing access
 * to someone's bank data, so a leaked database copy alone must not reveal one.
 */

const ALGORITHM = "aes-256-gcm";
const KEY_BYTES = 32;
const IV_BYTES = 12;
const TAG_BYTES = 16;

export interface TokenKeyring {
  /** The key new tokens are encrypted with: the highest version present. */
  currentVersion: number;
  keys: ReadonlyMap<number, Buffer>;
}

export interface EncryptedToken {
  accessTokenEncrypted: string;
  keyVersion: number;
}

/**
 * Parse `BANK_TOKEN_KEYS`, e.g. `1:<base64>,2:<base64>`. Old versions stay listed
 * during a rotation so existing tokens can still be read. Errors never quote the
 * value, because they can end up in logs.
 */
export function parseTokenKeys(raw: string): TokenKeyring {
  const keys = new Map<number, Buffer>();
  for (const entry of raw.split(",")) {
    const match = /^([1-9]\d{0,5}):([A-Za-z0-9+/]+={0,2})$/.exec(entry.trim());
    const key = match && Buffer.from(match[2], "base64");
    if (!match || !key || key.length !== KEY_BYTES) {
      throw new Error("BANK_TOKEN_KEYS must be a list of version:base64 32-byte keys");
    }
    const version = Number(match[1]);
    if (keys.has(version)) throw new Error("BANK_TOKEN_KEYS repeats a version");
    keys.set(version, key);
  }
  return { currentVersion: Math.max(...keys.keys()), keys };
}

export function encryptToken(token: string, keyring: TokenKeyring): EncryptedToken {
  const iv = randomBytes(IV_BYTES);
  const key = requireKey(keyring, keyring.currentVersion);
  const cipher = createCipheriv(ALGORITHM, key, iv, { authTagLength: TAG_BYTES });
  const body = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return {
    accessTokenEncrypted: Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64"),
    keyVersion: keyring.currentVersion,
  };
}

/** Throws when the value was altered or its key is missing; never returns a guess. */
export function decryptToken(stored: EncryptedToken, keyring: TokenKeyring): string {
  const key = requireKey(keyring, stored.keyVersion);
  const data = Buffer.from(stored.accessTokenEncrypted, "base64");
  if (data.length <= IV_BYTES + TAG_BYTES) throw new Error("Encrypted bank token is malformed");
  const decipher = createDecipheriv(ALGORITHM, key, data.subarray(0, IV_BYTES), {
    authTagLength: TAG_BYTES,
  });
  decipher.setAuthTag(data.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
  return Buffer.concat([
    decipher.update(data.subarray(IV_BYTES + TAG_BYTES)),
    decipher.final(),
  ]).toString("utf8");
}

function requireKey(keyring: TokenKeyring, version: number): Buffer {
  const key = keyring.keys.get(version);
  if (!key) throw new Error(`Bank token key version ${version} is not configured`);
  return key;
}
