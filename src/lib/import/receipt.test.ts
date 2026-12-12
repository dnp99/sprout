import { describe, expect, it } from "vitest";
import { isReceiptImage, receiptEntryDraft, validateReceipt } from "./receipt";
describe("receipt extraction boundary", () => {
  it("preserves items and total separately without double counting", () => {
    const result = validateReceipt({
      merchant: "Store",
      date: "2026-10-28",
      totalCents: 1100,
      items: [
        { description: "Food", amountCents: 1000 },
        { description: "Tax", amountCents: 100 },
      ],
    });
    expect(result?.items.reduce((sum, r) => sum + r.amountCents, 0)).toBe(1100);
    expect(result?.items).toHaveLength(2);
  });
  it("rejects unreadable, decimal and unsafe item amounts", () => {
    for (const amountCents of [null, 1.5, -1, Infinity, 100000001])
      expect(
        validateReceipt({ merchant: "Store", items: [{ description: "Food", amountCents }] }),
      ).toBeNull();
    expect(validateReceipt({ merchant: "Store", items: [] })).toBeNull();
  });
  it("leaves missing or invalid dates for manual correction", () => {
    expect(
      validateReceipt({
        merchant: "Store",
        date: "2026-02-30",
        items: [{ description: "Food", amountCents: 100 }],
      })?.date,
    ).toBe("");
    expect(
      validateReceipt({
        merchant: "Store",
        date: "2026-99-99",
        items: [{ description: "Food", amountCents: 100 }],
      })?.date,
    ).toBe("");
  });
});

describe("receipt to single Add-sheet entry", () => {
  const items = [
    { description: "Food", amountCents: 1000 },
    { description: "Tax", amountCents: 130 },
  ];
  it("prefers the printed total so tax, tips and discounts are counted once", () => {
    expect(
      receiptEntryDraft({ merchant: "Store", date: "2026-12-01", totalCents: 1200, items }),
    ).toEqual({ merchant: "Store", amountCents: 1200, date: "2026-12-01" });
  });
  it("falls back to the item sum when no total was readable", () => {
    expect(receiptEntryDraft({ merchant: "Store", date: "", totalCents: null, items })).toEqual({
      merchant: "Store",
      amountCents: 1130,
      date: "",
    });
  });
  it("accepts only supported image types up to 5 MB", () => {
    expect(isReceiptImage({ type: "image/jpeg", size: 1 })).toBe(true);
    expect(isReceiptImage({ type: "image/heic", size: 1 })).toBe(false);
    expect(isReceiptImage({ type: "image/png", size: 0 })).toBe(false);
    expect(isReceiptImage({ type: "image/webp", size: 5 * 1024 * 1024 + 1 })).toBe(false);
  });
});
