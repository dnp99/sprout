import type { SproutCategoryKey } from "../category-map";
import type { ImportMapping } from "../types";
import type { ImportPreset } from "./types";

/** American Express card activity export: `Date, Date Processed, Description,
 *  Amount`. Amex's Amount is INVERTED versus Sprout — a purchase is a POSITIVE
 *  number and a statement payment/credit is negative — so `expensesArePositive`
 *  negates it into Sprout's convention (negative = expense). The dates are a
 *  spaced, named month ("09 Dec 2026"), which the date parser handles directly.
 *  "PAYMENT RECEIVED - THANK YOU" rows are the card being paid off; `classify`
 *  recognizes them as payments and excludes them from budget math. */
export const amexMapping: ImportMapping = {
  name: "American Express",
  date: { column: "Date", format: "DD MMM YYYY" },
  merchant: { column: "Description" },
  amount: { mode: "signed", column: "Amount", expensesArePositive: true },
  decimal: "period",
};

/** Amex exports carry no category column, so there is no source→Sprout mapping;
 *  merchants are categorized by Sprout's merchant rules and the AI fallback. */
export const amexCategoryMap: Record<string, SproutCategoryKey> = {};

export const amexPreset: ImportPreset = {
  id: "amex",
  label: "American Express",
  mapping: amexMapping,
  categoryMap: amexCategoryMap,
  detection: {
    // "Date Processed" is Amex-specific and REQUIRED here, so a generic
    // Date/Description/Amount bank export never auto-detects as Amex (and never
    // has its signs silently flipped).
    requiredHeaders: ["Date", "Date Processed", "Description", "Amount"],
    distinctiveHeaders: ["Date Processed"],
    filenameHints: ["amex", "americanexpress", "activity"],
  },
};
