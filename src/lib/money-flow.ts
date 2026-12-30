import type { SpendingRecord } from "./overview-insights";
import type { TrendsPageModel, TrendsRow } from "./trends-page";

/**
 * The money flow chart: where income came from, and what it became. Amounts are
 * the page's own; the pixel layout is worked out here too, so it can be tested.
 */

/** Categories drawn before the rest are gathered into one strand. */
const MAX_CATEGORIES = 5;
const MAX_SOURCES = 3;
/** Subcategories drawn when a category is opened, before the same is done to them. */
const MAX_PARTS = 5;

export interface FlowStrand {
  /** A category or source key; the gathered rest and what was left have none. The
   * rest of a category's parts keeps that category's key, so two stay apart. */
  key: string | null;
  /** An opened category becomes a heading over its parts, which carry its money. */
  kind: "source" | "category" | "heading" | "part" | "partRest" | "rest" | "left";
  cents: number;
  /** A parent's subcategories and its own spending, when it has both. */
  parts?: FlowStrand[];
}

/** The strands to draw, with each opened category replaced by its parts. */
export function openStrands(strands: FlowStrand[], open: string[]): FlowStrand[] {
  return strands.flatMap((strand) =>
    strand.parts && strand.key !== null && open.includes(strand.key)
      ? [{ ...strand, kind: "heading" as const }, ...strand.parts]
      : [strand],
  );
}

/** The money a strand carries itself. A refund larger than its category carries none. */
export const strandCents = (strand: FlowStrand) =>
  strand.kind === "heading" ? 0 : Math.max(0, strand.cents);

/** `full` names every strand, for full screen. */
export function moneyFlow(page: TrendsPageModel, categoryRows: TrendsRow[], full = false) {
  const { incomeCents, expenseCents, netCents } = page.summary;
  const into = gather(sourceTotals(page.rows), full ? Infinity : MAX_SOURCES, "source");
  const out = gather(
    categoryRows,
    full ? Infinity : MAX_CATEGORIES,
    "category",
    full ? Infinity : MAX_PARTS,
  );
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
  rows: Pick<TrendsRow, "key" | "cents" | "parts">[],
  max: number,
  kind: "source" | "category",
  maxParts = Infinity,
): FlowStrand[] {
  const sorted = [...rows].filter((row) => row.cents !== 0).sort((a, b) => b.cents - a.cents);
  const positive = sorted.filter((row) => row.cents > 0);
  const named = positive.slice(
    0,
    sorted.length === max + 1 && positive.length > max ? max + 1 : max,
  );
  const restCents = sorted.slice(named.length).reduce((total, row) => total + row.cents, 0);
  const strands: FlowStrand[] = named.map(({ key, cents, parts }) => ({
    key,
    kind,
    cents,
    ...(parts && { parts: gatherParts(key, parts, maxParts) }),
  }));
  if (restCents > 0) strands.push({ key: null, kind: "rest", cents: restCents });
  return strands;
}

/** A category's largest parts, then the others as one that still adds up. */
function gatherParts(key: string, parts: TrendsRow[], max: number): FlowStrand[] {
  const sorted = parts.filter((part) => part.cents !== 0).sort((a, b) => b.cents - a.cents);
  const named = sorted.length > max + 1 ? sorted.slice(0, max) : sorted;
  const rest = sorted.slice(named.length);
  return [
    ...named.map((part) => ({ key: part.key, kind: "part" as const, cents: part.cents })),
    ...(rest.length
      ? [
          {
            key,
            kind: "partRest" as const,
            cents: rest.reduce((total, part) => total + part.cents, 0),
          },
        ]
      : []),
  ];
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

/** Where one strand is drawn: its label's room, its bar, and its end at the income bar. */
export interface FlowPlace {
  top: number;
  height: number;
  barTop: number;
  barHeight: number;
  hubTop: number;
  hubHeight: number;
}

export interface FlowLayout {
  height: number;
  /** Tops of the income bar and of the sources, both centred in the height. */
  hubTop: number;
  leftTop: number;
  places: Record<string, FlowPlace>;
}

/** The same for a category whether it is open or closed, so it moves, not blinks. */
export const strandId = ({ kind, key }: FlowStrand) =>
  `${kind === "heading" ? "category" : kind}:${key}`;

/** Each category's place in the ring, which orders them the same way, so the two can
 * share colours. Subcategories take their category's; everything gathered has null. */
export function strandRanks(out: FlowStrand[]): Record<string, number | null> {
  const ranks: Record<string, number | null> = {};
  let rank = 0;
  for (const strand of out) {
    if (strand.kind === "left") continue;
    const own = strand.kind === "category" ? rank++ : null;
    for (const each of [strand, ...(strand.parts ?? [])]) ranks[strandId(each)] = own;
  }
  return ranks;
}

export function flowLayout(
  out: FlowStrand[],
  sizes: { pxPerCent: number; minSlot: number; hubHeight: number; leftHeight: number },
): FlowLayout {
  const { pxPerCent, minSlot, hubHeight, leftHeight } = sizes;
  const column = flowColumn(out.map(strandCents), pxPerCent, minSlot);
  const height = Math.max(column.height, leftHeight, hubHeight);
  const top = (height - column.height) / 2;
  const hubTop = (height - hubHeight) / 2;
  let used = 0;
  const places: Record<string, FlowPlace> = {};
  out.forEach((strand, index) => {
    const slot = column.slots[index];
    const px = strandCents(strand) * pxPerCent;
    places[strandId(strand)] = {
      top: top + slot.top,
      height: slot.height,
      barTop: top + slot.barTop,
      barHeight: slot.barHeight,
      hubTop: hubTop + used,
      hubHeight: px,
    };
    used += px;
  });
  return { height, hubTop, leftTop: (height - leftHeight) / 2, places };
}

/** The layout to start moving from when a category opens or closes: its parts begin
 * inside its bar, or its bar begins where its parts were, so the money never leaves. */
export function splitFrom(drawn: FlowLayout, strand: FlowStrand, opening: boolean): FlowLayout {
  const id = strandId(strand);
  const own = drawn.places[id];
  const parts = strand.parts ?? [];
  if (!own || !parts.length) return drawn;
  const places = { ...drawn.places };
  if (opening) {
    const total = Math.max(
      1,
      parts.reduce((sum, part) => sum + strandCents(part), 0),
    );
    let before = 0;
    for (const part of parts) {
      const share = strandCents(part) / total;
      places[strandId(part)] = {
        ...own,
        barTop: own.barTop + own.barHeight * before,
        barHeight: own.barHeight * share,
        hubTop: own.hubTop + own.hubHeight * before,
        hubHeight: own.hubHeight * share,
      };
      before += share;
    }
  } else {
    const were = parts.map((part) => drawn.places[strandId(part)]).filter(Boolean);
    if (!were.length) return drawn;
    const last = were[were.length - 1];
    places[id] = {
      ...own,
      barTop: were[0].barTop,
      barHeight: last.barTop + last.barHeight - were[0].barTop,
      hubTop: were[0].hubTop,
      hubHeight: last.hubTop + last.hubHeight - were[0].hubTop,
    };
  }
  return { ...drawn, places };
}

/** Part of the way from one layout to another; a strand new to it is already in place. */
export function mixLayouts(from: FlowLayout, to: FlowLayout, at: number): FlowLayout {
  const mix = (a: number, b: number) => a + (b - a) * at;
  const places: Record<string, FlowPlace> = {};
  for (const [id, end] of Object.entries(to.places)) {
    const start = from.places[id] ?? end;
    places[id] = {
      top: mix(start.top, end.top),
      height: mix(start.height, end.height),
      barTop: mix(start.barTop, end.barTop),
      barHeight: mix(start.barHeight, end.barHeight),
      hubTop: mix(start.hubTop, end.hubTop),
      hubHeight: mix(start.hubHeight, end.hubHeight),
    };
  }
  return {
    height: mix(from.height, to.height),
    hubTop: mix(from.hubTop, to.hubTop),
    leftTop: mix(from.leftTop, to.leftTop),
    places,
  };
}
