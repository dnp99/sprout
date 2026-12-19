import { createHash } from "node:crypto";
import type { ImportMapping, ImportPreview } from "./types";
import type { SproutCategoryKey } from "./category-map";

/** Short-lived, in-memory cache for import previews, keyed by the exact
 *  file + mapping signature. A preview runs the AI fallback, which costs money
 *  per unique merchant; re-opening the Review step or re-fetching with the same
 *  file and mapping must not re-spend. The cache is per server instance and
 *  intentionally ephemeral — a cold start or a changed mapping simply re-derives.
 *
 *  Keyed by user so one user's preview can never surface another's rows. */

const TTL_MS = 10 * 60 * 1000; // 10 minutes — long enough to review, short enough to stay fresh.
const MAX_ENTRIES = 50;

interface Entry {
  value: ImportPreview;
  expires: number;
}

const cache = new Map<string, Entry>();

/** A stable signature for a preview request. Changing the CSV, the mapping, the
 *  category map, or the AI flag yields a different key (so a re-mapped file is a
 *  fresh preview), while an identical repeat hits the cache. */
export function previewSignature(input: {
  userId: string;
  csv: string;
  mapping: ImportMapping;
  categoryMap: Record<string, SproutCategoryKey>;
  aiCategorize: boolean;
  /** Destination beyond the user's own ledger (group, revision and payer). */
  scope?: string;
}): string {
  const payload = JSON.stringify({
    u: input.userId,
    c: input.csv,
    m: input.mapping,
    k: input.categoryMap,
    ai: input.aiCategorize,
    s: input.scope,
  });
  return createHash("sha256").update(payload).digest("hex");
}

export function getCachedPreview(signature: string): ImportPreview | null {
  const entry = cache.get(signature);
  if (!entry) return null;
  if (entry.expires < Date.now()) {
    cache.delete(signature);
    return null;
  }
  return entry.value;
}

export function setCachedPreview(signature: string, value: ImportPreview): void {
  // Simple bound: drop the oldest insertion when full (Map preserves order).
  if (cache.size >= MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(signature, { value, expires: Date.now() + TTL_MS });
}

/** Test-only: clear the cache between cases. */
export function clearPreviewCache(): void {
  cache.clear();
}
