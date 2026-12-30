"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import {
  flowColumn,
  flowLayout,
  openStrands,
  splitFrom,
  strandCents,
  strandId,
  strandRanks,
  type FlowStrand,
  type MoneyFlow,
} from "@/lib/money-flow";
import { shareLabel } from "@/lib/share-label";
import { CHART_INK, FULL_PIE_SLICES, PIE_SLICES, sliceInk, trendsFocus } from "./trends-ui";
import { useFlowMotion } from "./useFlowMotion";

/** Height of all the money, before labels ask for more room. */
const PLOT_PX = 200;
const FULL_PLOT_PX = 380;
/** Two lines of label, and a full touch target. */
const MIN_SLOT_PX = 44;

/** Income on the left becoming categories and what was left on the right. Phones
 * leave out the sources, so every label keeps its full size, and full screen lists
 * them above instead. Categories wear the ring's colours, and a category's arrow
 * splits its strand into subcategories. */
export function MoneyFlowChart({
  flow,
  full = false,
  nameOf,
  openKeys,
  onOpenKeysChange,
  onOpenCategory,
  onOpenIncome,
  onOpenNet,
}: {
  flow: MoneyFlow;
  full?: boolean;
  /** Categories split into their subcategories. */
  openKeys: string[];
  onOpenKeysChange: (keys: string[]) => void;
  /** `within` leaves out a parent's name that the heading already shows. */
  nameOf: (key: string, within?: boolean) => string;
  onOpenCategory: (key: string) => void;
  onOpenIncome: () => void;
  onOpenNet: () => void;
}) {
  const t = useTranslations("trendsPage");
  const trends = useTranslations("trends");
  const fmt = useFormatters();
  const { incomeCents, overCents, into } = flow;
  const out = openStrands(flow.out, openKeys);
  // Names line up only when at least one category has something to open.
  const families = flow.out.some((strand) => strand.parts);
  const scale =
    (full ? FULL_PLOT_PX : PLOT_PX) /
    Math.max(1, ...[into, out].map(total), incomeCents + overCents);
  const left = flowColumn(into.map(strandCents), scale, MIN_SLOT_PX);
  const hubHeight = Math.max(total(out), incomeCents + overCents) * scale;
  const { drawn, progress, start } = useFlowMotion(
    flowLayout(out, {
      pxPerCent: scale,
      minSlot: MIN_SLOT_PX,
      hubHeight,
      leftHeight: left.height,
    }),
  );
  const { height, hubTop, leftTop, places } = drawn;
  /** The category opened last: its labels fade in while its strand splits. */
  const [splitKey, setSplitKey] = useState<string | null>(null);
  const percent = (cents: number) => shareLabel((cents / incomeCents) * 100, fmt.locale);
  const label = (strand: FlowStrand) => {
    if (strand.kind === "left") return t("flowLeft");
    if (strand.kind === "rest") return t("flowRest");
    if (strand.kind === "partRest") return t("flowPartRest");
    if (strand.kind === "source") return strand.key || trends("unassignedIncome");
    return nameOf(strand.key ?? "", strand.kind === "part");
  };
  const toggle = (strand: FlowStrand) => {
    const key = strand.key ?? "";
    const opening = !openKeys.includes(key);
    start(splitFrom(drawn, strand, opening));
    setSplitKey(opening ? key : null);
    onOpenKeysChange(opening ? [...openKeys, key] : openKeys.filter((open) => open !== key));
  };
  const entering = new Set(
    out
      .find((strand) => strand.key === splitKey && strand.kind === "heading")
      ?.parts?.map(strandId),
  );
  const ranks = strandRanks(flow.out);
  const ink = (strand: FlowStrand) =>
    strand.kind === "left"
      ? "var(--pos)"
      : sliceInk(ranks[strandId(strand)] ?? null, full ? FULL_PIE_SLICES : PIE_SLICES);
  const indent = (strand: FlowStrand) =>
    strand.kind === "part" || strand.kind === "partRest" ? "pl-11" : families ? "pl-9" : "pl-1.5";
  const amount = (strand: FlowStrand) => (
    <>
      <span className="line-clamp-2 break-words text-meta leading-tight text-muted">
        {label(strand)}
      </span>
      <span className="block text-label font-semibold tabular-nums text-ink">
        {fmt.money(strand.cents)}
        <span className="font-medium text-muted"> · {percent(strand.cents)}</span>
      </span>
    </>
  );
  return (
    <div className="mt-2" role="group" aria-label={t("chartMoneyFlow")} data-money-flow>
      {/* The page already shows it above the chart. */}
      {full && (
        <div className="flex">
          <span className="hidden w-[32%] lg:block" />
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={onOpenIncome}
            className={`-ml-1.5 flex min-h-11 items-center gap-1.5 rounded-[8px] px-1.5 text-label text-muted hover:bg-track ${trendsFocus}`}
          >
            {trends("income")}
            <span className="font-semibold tabular-nums text-ink">{fmt.money(incomeCents)}</span>
            <ChevronRight size={14} aria-hidden="true" />
          </button>
        </div>
      )}
      {full && (
        <ul className="mb-3 grid grid-cols-2 gap-3 lg:hidden">
          {into.map((strand) => (
            <li key={strandId(strand)}>{amount(strand)}</li>
          ))}
        </ul>
      )}
      <div className="flex" style={{ height }}>
        <ul className="relative hidden w-[32%] lg:block">
          <Bands
            height={height}
            strands={into.map((strand, index) => ({
              id: strandId(strand),
              from: [leftTop + left.slots[index].barTop, left.slots[index].barHeight],
              to: [hubTop + total(into.slice(0, index)) * scale, strand.cents * scale],
              color: CHART_INK,
            }))}
          />
          {into.map((strand, index) => (
            <li key={strand.key ?? strand.kind}>
              <Bar
                top={leftTop + left.slots[index].barTop}
                height={left.slots[index].barHeight}
                color={CHART_INK}
              />
              <div
                className="absolute left-0 right-2 flex flex-col justify-center pl-4"
                style={{
                  top: leftTop + left.slots[index].top,
                  height: left.slots[index].height,
                }}
              >
                {amount(strand)}
              </div>
            </li>
          ))}
        </ul>
        <span className="relative w-2.5 flex-none" aria-hidden="true">
          <span
            className="absolute inset-x-0 overflow-hidden rounded-[2px]"
            style={{ top: hubTop, height: hubHeight, background: CHART_INK }}
          >
            {/* What income did not cover; the net above says it in figures. */}
            <span
              className="absolute inset-x-0 bottom-0 bg-danger"
              style={{ height: overCents * scale }}
            />
          </span>
        </span>
        <span className="relative min-w-0 flex-1">
          <Bands
            height={height}
            strands={out
              .filter((strand) => strandCents(strand) > 0)
              .map((strand) => {
                const place = places[strandId(strand)];
                return {
                  id: strandId(strand),
                  from: [place.hubTop, place.hubHeight],
                  to: [place.barTop, place.barHeight],
                  color: ink(strand),
                  outlined: strand.kind === "left",
                };
              })}
          />
        </span>
        <ul className="relative w-max max-w-[63%] flex-none lg:max-w-[45%]">
          {/* The labels are placed by hand, so this unseen copy gives the column the width
              of the longest one, opened or not, and leaves the rest of the card to the strands. */}
          <li className="invisible h-0 overflow-hidden" aria-hidden="true">
            {flow.out
              .flatMap((strand) => [strand, ...(strand.parts ?? [])])
              .map((strand) => (
                <div key={strandId(strand)} className={`ml-3 pr-1.5 ${indent(strand)}`}>
                  {amount(strand)}
                </div>
              ))}
          </li>
          {out.map((strand) => {
            const place = places[strandId(strand)];
            const slot = { top: place.top, height: place.height };
            const lastPart = strand.kind === "heading" && strand.parts?.at(-1);
            const end = lastPart && places[strandId(lastPart)];
            // One action for the whole label: open up where there is more inside,
            // otherwise show the records. "Where it went" lists a whole category's.
            const splits = !!strand.parts && strand.key !== null;
            const open = splits
              ? () => toggle(strand)
              : strand.kind === "left"
                ? onOpenNet
                : strand.kind === "rest" || strand.kind === "partRest"
                  ? undefined
                  : () => onOpenCategory(strand.key ?? "");
            const Label = open ? "button" : "div";
            return (
              <li
                key={strandId(strand)}
                style={entering.has(strandId(strand)) ? { opacity: progress } : undefined}
              >
                {strandCents(strand) > 0 && (
                  <Bar top={place.barTop} height={place.barHeight} color={ink(strand)} />
                )}
                {/* Runs from the arrow down its subcategories, so they read as one family. */}
                {end && (
                  <span
                    aria-hidden="true"
                    className="absolute left-7 border-l border-edge"
                    style={{
                      top: place.top + place.height - 8,
                      height: Math.max(0, end.top + end.height / 2 + 8 - place.top - place.height),
                      opacity: strand.key === splitKey ? progress : 1,
                    }}
                  />
                )}
                <Label
                  type={open ? "button" : undefined}
                  aria-haspopup={open && !splits ? "dialog" : undefined}
                  aria-expanded={splits ? strand.kind === "heading" : undefined}
                  onClick={open}
                  className={`absolute left-3 right-0 flex min-w-0 flex-col justify-center rounded-[8px] pr-1.5 text-left ${indent(strand)} ${open ? `hover:bg-track ${trendsFocus}` : ""}`}
                  style={slot}
                >
                  {splits && (
                    <ChevronRight
                      size={15}
                      strokeWidth={2.2}
                      aria-hidden="true"
                      className={`absolute left-2 top-1/2 -translate-y-1/2 text-muted ${strand.kind === "heading" ? "rotate-90" : ""}`}
                    />
                  )}
                  <span className="block w-full min-w-0">{amount(strand)}</span>
                </Label>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

const total = (strands: FlowStrand[]) =>
  strands.reduce((sum, strand) => sum + strandCents(strand), 0);

function Bar({ top, height, color }: { top: number; height: number; color: string }) {
  return (
    <span
      aria-hidden="true"
      className="absolute left-0 w-2.5 rounded-[2px]"
      style={{ top, height, background: color }}
    />
  );
}

/** Curved strands between two columns, stretched to whatever width there is. */
function Bands({
  height,
  strands,
}: {
  height: number;
  /** Each end as its top and its height. */
  strands: {
    id: string;
    from: [number, number];
    to: [number, number];
    color: string;
    /** Money left over: its green is also some themes' first category colour. */
    outlined?: boolean;
  }[];
}) {
  return (
    <svg
      aria-hidden="true"
      className="absolute inset-0 h-full w-full"
      viewBox={`0 0 100 ${height}`}
      preserveAspectRatio="none"
    >
      {strands.map(({ id, from: [a, aSize], to: [b, bSize], color, outlined }) => (
        <path
          key={id}
          d={`M0 ${a}C50 ${a} 50 ${b} 100 ${b}V${b + bSize}C50 ${b + bSize} 50 ${a + aSize} 0 ${a + aSize}Z`}
          style={{ fill: color }}
          fillOpacity={outlined ? 0.1 : 0.3}
          {...(outlined && {
            stroke: color,
            strokeWidth: 1.5,
            vectorEffect: "non-scaling-stroke",
          })}
        />
      ))}
    </svg>
  );
}
