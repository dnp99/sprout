import { describe, expect, it } from "vitest";
import { buildImportRows } from "../pipeline";
import { amexMapping } from "./amex";
import { detectPreset, getPreset } from "./index";

const HEADERS = ["Date", "Date Processed", "Description", "Amount"];

describe("American Express preset", () => {
  it("is registered and detected from its headers at high confidence", () => {
    expect(getPreset("amex")?.id).toBe("amex");
    expect(detectPreset(HEADERS, "activity.csv")).toEqual({ presetId: "amex", confidence: "high" });
  });

  it("does NOT claim a generic Date/Description/Amount export (no auto sign flip)", () => {
    // Missing "Date Processed" ⇒ Amex is ineligible, so a plain bank export is
    // never silently inverted.
    expect(detectPreset(["Date", "Description", "Amount"]).presetId).toBe("custom");
  });

  it("inverts Amex's sign convention: purchases become expenses, payments money-in", () => {
    const rows = buildImportRows(
      [
        {
          Date: "09 Dec 2026",
          "Date Processed": "09 Dec 2026",
          Description: "UBER EATS TORONTO",
          Amount: "26.95",
        },
        {
          Date: "03 Dec 2026",
          "Date Processed": "04 Dec 2026",
          Description: "PAYMENT RECEIVED - THANK YOU",
          Amount: "-1600.00",
        },
      ],
      amexMapping,
    );

    const uber = rows.find((r) => r.merchant.includes("UBER"))!;
    expect(uber.amountCents).toBe(-2695); // a purchase is an expense
    expect(uber.kind).toBe("expense");
    expect(uber.occurredAt).toBe("2026-12-09");

    const payment = rows.find((r) => r.merchant.includes("PAYMENT"))!;
    expect(payment.amountCents).toBe(160000); // flipped to money-in…
    expect(payment.kind).toBe("payment"); // …but recognized as a card payment,
    expect(payment.excludeFromBudget).toBe(true); // so it never counts as income
  });
});
