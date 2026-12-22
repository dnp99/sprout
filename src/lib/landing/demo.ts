import { parseCapture } from "@/lib/ingest/parse";

/** Logic behind the landing page's "try it" ledger. It uses the same
 *  deterministic parser as Siri and WhatsApp capture, so the demo can't promise
 *  something the product doesn't do. Nothing here is sent or saved. */

export interface DemoEntry {
  id: number;
  merchant: string;
  emoji: string;
  category: string;
  /** Signed cents, like every Sprout record. */
  amountCents: number;
  day: "Today" | "Yesterday";
}

export const DEMO_BUDGET_CENTS = 240000;
/** Spent earlier in the month, before the rows on show. */
const EARLIER_SPENT_CENTS = 126875;
const MAX_CENTS = 10_000_000;
const VISIBLE_ROWS = 4;

export const DEMO_EXAMPLES = ["coffee 4.50", "bus pass yesterday 31", "got paid 3200"];

export const DEMO_START: DemoEntry[] = (
  [
    [4, "Maple Market", "🛒", "Groceries", -8420, "Today"],
    [3, "City Transit", "🚕", "Transport", -3100, "Today"],
    [2, "Hydro bill", "🏠", "Bills", -9600, "Yesterday"],
    [1, "Corner Bakery", "🛒", "Groceries", -1275, "Yesterday"],
  ] as const
).map(([id, merchant, emoji, category, amountCents, day]) => ({
  id,
  merchant,
  emoji,
  category,
  amountCents,
  day,
}));

/** A few everyday words, enough to show categories being filled in. The app
 *  itself uses rules, past choices and AI instead of this list. */
const CATEGORIES: [RegExp, string, string][] = [
  [/\b(?:coffee|caf[eé]|tea|latte)s?(?!\p{L})/iu, "☕", "Coffee"],
  [/\b(?:grocer(?:y|ies)|market|supermarket|milk|bread)s?(?!\p{L})/iu, "🛒", "Groceries"],
  [
    /\b(?:lunch|dinner|breakfast|pizza|sushi|burger|restaurant|takeout)s?(?!\p{L})/iu,
    "🍽️",
    "Dining out",
  ],
  [/\b(?:bus|train|transit|taxi|uber|gas|parking|subway)s?(?!\p{L})/iu, "🚕", "Transport"],
  [/\b(?:rent|hydro|phone|internet|bill|insurance)s?(?!\p{L})/iu, "🏠", "Bills"],
  [/\b(?:movie|cinema|concert|game|book)s?(?!\p{L})/iu, "🎟️", "Fun"],
];

export type DemoResult = { entry: DemoEntry } | { hint: string };

export function readDemoEntry(text: string, id: number): DemoResult {
  const draft = parseCapture(text);
  if (draft.needsClarification || draft.amountCents === 0)
    return { hint: "Add one amount, like “coffee 4.50”." };
  if (Math.abs(draft.amountCents) > MAX_CENTS)
    return { hint: "That’s more than this demo can hold. Try a smaller amount." };
  const income = draft.amountCents > 0;
  const match = income ? undefined : CATEGORIES.find(([words]) => words.test(draft.merchant));
  return {
    entry: {
      id,
      merchant: draft.merchant,
      emoji: income ? "💵" : (match?.[1] ?? "🏷️"),
      category: income ? "Income" : (match?.[2] ?? "Pick a category"),
      amountCents: draft.amountCents,
      day: /\byesterday\b/i.test(text) ? "Yesterday" : "Today",
    },
  };
}

/** Income is reported separately in Sprout, so only expenses use the budget. */
export function demoBudget(entries: DemoEntry[]) {
  const spentCents = entries.reduce(
    (sum, entry) => sum + Math.max(0, -entry.amountCents),
    EARLIER_SPENT_CENTS,
  );
  const leftCents = DEMO_BUDGET_CENTS - spentCents;
  return {
    spentCents,
    leftCents,
    usedPercent: Math.min(100, (spentCents / DEMO_BUDGET_CENTS) * 100),
  };
}

/** Newest first; older rows still count toward the budget once out of view. */
export function visibleEntries(entries: DemoEntry[]) {
  return entries.slice(0, VISIBLE_ROWS);
}
