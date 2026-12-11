import { beforeEach, describe, expect, it } from "vitest";
import {
  clearPreviewCache,
  getCachedPreview,
  previewSignature,
  setCachedPreview,
} from "./preview-cache";
import type { ImportMapping, ImportPreview } from "./types";

const mapping: ImportMapping = {
  name: "test",
  date: { column: "Date" },
  merchant: { column: "Merchant" },
  amount: { mode: "signed", column: "Amount" },
};

const base = {
  userId: "user-1",
  csv: "Date,Merchant,Amount\n2026-06-01,Whole Foods,-64.20",
  mapping,
  categoryMap: {},
  aiCategorize: true,
};

const preview: ImportPreview = { rows: [], aiCategorized: 3 };

describe("previewSignature", () => {
  it("is stable for identical requests (so a repeat preview hits the cache)", () => {
    expect(previewSignature(base)).toBe(previewSignature({ ...base }));
  });

  it("differs when the CSV, mapping, or AI flag changes", () => {
    expect(previewSignature(base)).not.toBe(previewSignature({ ...base, csv: base.csv + "\n" }));
    expect(previewSignature(base)).not.toBe(previewSignature({ ...base, aiCategorize: false }));
    expect(previewSignature(base)).not.toBe(
      previewSignature({ ...base, mapping: { ...mapping, flipSigns: true } }),
    );
  });

  it("isolates users — same file, different user is a different key", () => {
    expect(previewSignature(base)).not.toBe(previewSignature({ ...base, userId: "user-2" }));
  });
});

describe("preview cache", () => {
  beforeEach(() => clearPreviewCache());

  it("returns a stored preview and null for an unknown signature", () => {
    const sig = previewSignature(base);
    expect(getCachedPreview(sig)).toBeNull();
    setCachedPreview(sig, preview);
    expect(getCachedPreview(sig)).toBe(preview);
  });
});
