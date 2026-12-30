import type { SpendingRecord } from "./overview-insights";
import type { TrendsPageModel, TrendsRow } from "./trends-page";

/**
 * The money flow chart: where income came from, and what it became. Amounts are
 * the page's own; the pixel layout is worked out here too, so it can be tested.
 */

/** Categories drawn before the rest are gathered into one strand. */
const MAX_CATEGORIES = 5;
const MAX_SOURCES = 3;

export interface FlowStrand {
  /** A category or source key; the gathered rest and what was left have none. */
  key: string | null;
  kind: "source" | "category" | "rest" | "left";
  cents: number;
}

export function moneyFlow(page: TrendsPageModel, categoryRows: TrendsRow[]) {
  const { incomeCents, expenseCents, netCents } = page.summary;
  const into = gather(sourceTotals(page.rows), MAX_SOURCES, "source");
  const out = gather(categoryRows, MAX_CATEGORIES, "category");
  if (netCents > 0) out.push({ key: null, kind: "left", cents: netCents });
  return {
    incomeCents,
    into,
    out: out.sort(
      (a, b) => Number(a.kind === "rest") - Number(b.kind === "rest") || b.cents - a.cents,
    ),
    /** Spending that income did not cover. */
    overCents: Math.max(0, expenseCents - incomeCents),
  };
}

export type MoneyFlow = ReturnType<typeof moneyFlow>;

function sourceTotals(rows: SpendingRecord[]) {
  const totals = new Map<string, number>();
  for (const row of rows) {
    if (!row.isIncome) continue;
    const key = row.incomeSourceName ?? "";
    totals.set(key, (totals.get(key) ?? 0) + row.amountCents);
  }
  return [...totals].map(([key, cents]) => ({ key, cents }));
}

/** The largest few, then everything smaller as one strand. A lone leftover keeps
 * its own name, and refunds that outweigh their category reduce the rest. */
function gather(
  rows: { key: string; cents: number }[],
  max: number,
  kind: "source" | "category",
): FlowStrand[] {
  const sorted = [...rows].filter((row) => row.cents !== 0).sort((a, b) => b.cents - a.cents);
  const positive = sorted.filter((row) => row.cents > 0);
  const named = positive.slice(
    0,
    sorted.length === max + 1 && positive.length > max ? max + 1 : max,
  );
  const restCents = sorted.slice(named.length).reduce((total, row) => total + row.cents, 0);
  const strands: FlowStrand[] = named.map(({ key, cents }) => ({ key, kind, cents }));
  if (restCents > 0) strands.push({ key: null, kind: "rest", cents: restCents });
  return strands;
}

export interface FlowSlot {
  /** Room for the strand and its label. */
  top: number;
  height: number;
  /** The strand's own bar, centred in that room. */
  barTop: number;
  barHeight: number;
}

/** Stacks strands so that even the thinnest keeps room for its label. */
export function flowColumn(amounts: number[], pxPerCent: number, minSlot: number) {
  let top = 0;
  const slots = amounts.map((cents): FlowSlot => {
    const barHeight = Math.max(2, cents * pxPerCent);
    const height = Math.max(minSlot, barHeight + 8);
    const slot = { top, height, barTop: top + (height - barHeight) / 2, barHeight };
    top += height;
    return slot;
  });
  return { slots, height: top };
}
