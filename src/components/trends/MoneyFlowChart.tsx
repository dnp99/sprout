"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { FamilyToggle } from "@/components/shared/budget-tracking/FamilyToggle";
import { useFormatters } from "@/i18n/useFormatters";
import {
  flowColumn,
  openStrands,
  strandCents,
  type FlowSlot,
  type FlowStrand,
  type MoneyFlow,
} from "@/lib/money-flow";
import { CHART_INK, CHART_INK_SOFT, trendsFocus } from "./trends-ui";

/** Height of all the money, before labels ask for more room. */
const PLOT_PX = 200;
/** Two lines of label, and a full touch target. */
const MIN_SLOT_PX = 44;

/** Income on the left becoming categories and what was left on the right. Phones
 * leave out the sources, so every label keeps its full size. A category's arrow
 * splits its strand into subcategories. */
export function MoneyFlowChart({
  flow,
  nameOf,
  onOpenCategory,
  onOpenIncome,
  onOpenNet,
}: {
  flow: MoneyFlow;
  /** `within` leaves out a parent's name that the heading already shows. */
  nameOf: (key: string, within?: boolean) => string;
  onOpenCategory: (key: string) => void;
  onOpenIncome: () => void;
  onOpenNet: () => void;
}) {
  const t = useTranslations("trendsPage");
  const trends = useTranslations("trends");
  const fmt = useFormatters();
  const [openKeys, setOpenKeys] = useState<string[]>([]);
  const { incomeCents, overCents, into } = flow;
  const out = openStrands(flow.out, openKeys);
  // Names line up only when at least one category has something to open.
  const families = out.some((strand) => strand.parts);
  const scale = PLOT_PX / Math.max(1, ...[into, out].map(total), incomeCents + overCents);
  const right = flowColumn(out.map(strandCents), scale, MIN_SLOT_PX);
  const left = flowColumn(into.map(strandCents), scale, MIN_SLOT_PX);
  const height = Math.max(right.height, left.height);
  const leftTop = (height - left.height) / 2;
  const rightTop = (height - right.height) / 2;
  const hubHeight = Math.max(total(out), incomeCents + overCents) * scale;
  const hubTop = (height - hubHeight) / 2;
  const percent = (cents: number) => `${Math.round((cents / incomeCents) * 100)}%`;
  const label = (strand: FlowStrand) => {
    if (strand.kind === "left") return t("flowLeft");
    if (strand.kind === "rest") return t("flowRest");
    if (strand.kind === "source") return strand.key || trends("unassignedIncome");
    return nameOf(strand.key ?? "", strand.kind === "part");
  };
  const toggle = (key: string) =>
    setOpenKeys((keys) =>
      keys.includes(key) ? keys.filter((open) => open !== key) : [...keys, key],
    );
  const ink = (kind: FlowStrand["kind"]) =>
    kind === "left" ? "var(--pos)" : kind === "source" ? CHART_INK : CHART_INK_SOFT;
  const indent = (strand: FlowStrand) =>
    strand.kind === "part" ? "pl-11" : families ? "pl-9" : "pl-1.5";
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
      <div className="flex" style={{ height }}>
        <ul className="relative hidden w-[32%] lg:block">
          <Bands
            height={height}
            strands={into.map((strand, index) => ({
              from: leftTop + left.slots[index].barTop,
              to: hubTop + total(into.slice(0, index)) * scale,
              size: left.slots[index].barHeight,
              color: ink("source"),
            }))}
          />
          {into.map((strand, index) => (
            <li key={strand.key ?? strand.kind}>
              <Bar slot={left.slots[index]} top={leftTop} color={ink("source")} />
              <div
                className="absolute left-0 right-2 flex flex-col justify-center pl-4"
                style={slotStyle(left.slots[index], leftTop)}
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
            {/* What income did not cover; the sentence above says it in words. */}
            <span
              className="absolute inset-x-0 bottom-0 bg-danger"
              style={{ height: overCents * scale }}
            />
          </span>
        </span>
        <span className="relative min-w-0 flex-1">
          <Bands
            height={height}
            strands={out.map((strand, index) => ({
              hidden: strandCents(strand) === 0,
              from: hubTop + total(out.slice(0, index)) * scale,
              to: rightTop + right.slots[index].barTop,
              size: right.slots[index].barHeight,
              color: ink(strand.kind),
            }))}
          />
        </span>
        <ul className="relative w-max max-w-[63%] flex-none lg:max-w-[45%]">
          {/* The labels are placed by hand, so this unseen copy gives the column the width
              of the longest one and leaves the rest of the card to the strands. */}
          <li className="invisible h-0 overflow-hidden" aria-hidden="true">
            {out.map((strand) => (
              <div key={`${strand.kind}:${strand.key}`} className={`ml-3 pr-1.5 ${indent(strand)}`}>
                {amount(strand)}
              </div>
            ))}
          </li>
          {out.map((strand, index) => {
            const slot = right.slots[index];
            const open =
              strand.kind === "left"
                ? onOpenNet
                : strand.kind === "rest"
                  ? undefined
                  : () => onOpenCategory(strand.key ?? "");
            const Label = open ? "button" : "div";
            return (
              <li key={`${strand.kind}:${strand.key}`}>
                {strandCents(strand) > 0 && (
                  <Bar slot={slot} top={rightTop} color={ink(strand.kind)} />
                )}
                {strand.parts && strand.key !== null && (
                  <span
                    className="absolute left-1.5 z-10 flex items-center"
                    style={slotStyle(slot, rightTop)}
                  >
                    <FamilyToggle
                      name={label(strand)}
                      open={strand.kind === "heading"}
                      onToggle={() => toggle(strand.key ?? "")}
                      className=""
                    />
                  </span>
                )}
                <Label
                  type={open ? "button" : undefined}
                  aria-haspopup={open ? "dialog" : undefined}
                  onClick={open}
                  className={`absolute left-3 right-0 flex min-w-0 flex-col justify-center rounded-[8px] pr-1.5 text-left ${indent(strand)} ${open ? `hover:bg-track ${trendsFocus}` : ""}`}
                  style={slotStyle(slot, rightTop)}
                >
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
const slotStyle = (slot: FlowSlot, top: number) => ({ top: top + slot.top, height: slot.height });

function Bar({ slot, top, color }: { slot: FlowSlot; top: number; color: string }) {
  return (
    <span
      aria-hidden="true"
      className="absolute left-0 w-2.5 rounded-[2px]"
      style={{ top: top + slot.barTop, height: slot.barHeight, background: color }}
    />
  );
}

/** Curved strands between two columns, stretched to whatever width there is. */
function Bands({
  height,
  strands,
}: {
  height: number;
  strands: { from: number; to: number; size: number; color: string; hidden?: boolean }[];
}) {
  return (
    <svg
      aria-hidden="true"
      className="absolute inset-0 h-full w-full"
      viewBox={`0 0 100 ${height}`}
      preserveAspectRatio="none"
    >
      {strands.map(({ from, to, size, color, hidden }, index) =>
        hidden ? null : (
          <path
            key={index}
            d={`M0 ${from}C50 ${from} 50 ${to} 100 ${to}V${to + size}C50 ${to + size} 50 ${from + size} 0 ${from + size}Z`}
            style={{ fill: color }}
            fillOpacity={0.3}
          />
        ),
      )}
    </svg>
  );
}
