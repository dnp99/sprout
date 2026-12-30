"use client";

import { useTranslations } from "next-intl";
import { FamilyToggle } from "@/components/shared/budget-tracking/FamilyToggle";
import { EntitySymbol } from "@/components/ui/EntitySymbol";
import { useFormatters } from "@/i18n/useFormatters";
import { shareLabel } from "@/lib/share-label";
import type { TrendsGrouping, TrendsRow, TrendsSide } from "@/lib/trends-page";
import { changeTone } from "./TrendsHero";
import { CHART_INK, sliceInk, trendsFocus } from "./trends-ui";

export interface BreakdownListProps {
  side: TrendsSide;
  rows: TrendsRow[];
  grouping: TrendsGrouping;
  nameOf: (key: string) => string;
  /** A subcategory's name under its parent's row. */
  partName: (key: string) => string;
  emojiOf: (key: string) => string | undefined;
  /** Parents whose subcategories are shown. */
  openFamilies: string[];
  onOpenFamiliesChange: (keys: string[]) => void;
  onOpen: (key: string) => void;
  /** Named slices in the ring this list explains; 0 without one. */
  slices: number;
}

/** Amounts with their share and change, each parent opening to its subcategories. */
export function BreakdownList({
  side,
  rows,
  grouping,
  nameOf,
  partName,
  emojiOf,
  openFamilies,
  onOpenFamiliesChange,
  onOpen,
  slices,
}: BreakdownListProps) {
  const group = useTranslations("groupTrends");
  const { locale } = useFormatters();
  const counted = grouping === "merchant";
  // Names line up only when at least one row has something to open.
  const families = rows.some((row) => row.parts);
  return (
    <ul className="grid gap-1">
      {rows.map((row, index) => {
        const open = !!row.parts && openFamilies.includes(row.key);
        const ink = slices ? sliceInk(index, slices) : undefined;
        return (
          <li key={row.key}>
            {/* The bar lies behind the whole row, its arrow included. */}
            <div className="relative isolate rounded-[8px] hover:bg-track">
              <span
                className="pointer-events-none absolute inset-y-0 left-0 -z-10 rounded-[8px]"
                style={{
                  width: `${row.pct}%`,
                  background: `color-mix(in srgb, ${ink ?? CHART_INK} 22%, transparent)`,
                }}
                aria-hidden="true"
                data-share-bar
              />
              {row.parts && (
                <FamilyToggle
                  name={nameOf(row.key)}
                  open={open}
                  onToggle={() =>
                    onOpenFamiliesChange(
                      open
                        ? openFamilies.filter((key) => key !== row.key)
                        : [...openFamilies, row.key],
                    )
                  }
                  className="absolute -left-1.5 top-1 lg:top-0"
                />
              )}
              <BreakdownRow
                row={row}
                side={side}
                name={nameOf(row.key)}
                emoji={emojiOf(row.key)}
                ink={ink}
                counted={counted}
                note={
                  counted
                    ? group("transactionCount", { count: row.count })
                    : shareLabel(row.pct, locale)
                }
                className={families ? "pl-8" : "pl-2.5"}
                onOpen={() => onOpen(row.key)}
              />
            </div>
            {open && (
              <ul className="pb-2 pl-8">
                {row.parts!.map((part) => (
                  <li key={part.key}>
                    <BreakdownRow
                      nested
                      row={part}
                      side={side}
                      name={partName(part.key)}
                      note={shareLabel(part.pct, locale)}
                      className="rounded-[8px] pl-2.5 hover:bg-track"
                      onOpen={() => onOpen(part.key)}
                    />
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** One amount with its share and change; opens the records behind it. */
function BreakdownRow({
  row,
  side,
  name,
  emoji,
  ink,
  note,
  counted = false,
  nested = false,
  className = "",
  onOpen,
}: {
  row: TrendsRow;
  side: TrendsSide;
  name: string;
  emoji?: string;
  /** The colour of this row's slice, when there is a pie to match. */
  ink?: string;
  note: string;
  /** The note counts transactions, which needs more room than a share. */
  counted?: boolean;
  /** A subcategory: lighter, and without a bar of its own. */
  nested?: boolean;
  className?: string;
  onOpen: () => void;
}) {
  const t = useTranslations("trendsPage");
  const fmt = useFormatters();
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={onOpen}
      className={`flex w-full items-center gap-3 rounded-[8px] pr-2.5 text-left text-body ${nested ? "min-h-11 py-1" : "min-h-[52px] py-1.5 lg:min-h-11"} ${className} ${trendsFocus}`}
    >
      <span
        className={`flex min-w-0 flex-1 items-center gap-1.5 text-ink ${nested ? "" : "font-medium"}`}
      >
        {ink && (
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            // Nothing spent means no slice, but the names still line up.
            style={{ background: row.cents > 0 ? ink : "transparent" }}
            aria-hidden="true"
            data-slice-ink
          />
        )}
        {emoji && (
          <span className="flex shrink-0" aria-hidden="true">
            <EntitySymbol emoji={emoji} size={16} />
          </span>
        )}
        <span className="min-w-0 break-words [overflow-wrap:anywhere]">{name}</span>
      </span>
      {/* Phones put the amount above its share and change; desktop lines all three
          up in columns that hold from row to row. */}
      <span
        className={`grid shrink-0 grid-cols-[1fr_auto] items-baseline text-right tabular-nums lg:gap-x-2 ${counted ? "lg:grid-cols-[76px_82px_94px]" : "lg:grid-cols-[76px_82px_42px]"}`}
      >
        <span
          className={`col-span-2 text-ink lg:col-span-1 lg:col-start-2 lg:row-start-1 ${nested ? "font-medium" : "font-semibold"}`}
        >
          {fmt.money(row.cents)}
        </span>
        <span className="text-meta text-muted lg:col-start-3 lg:row-start-1">{note}</span>
        {row.deltaCents !== null && (
          <span
            className={`pl-2 text-meta font-medium lg:col-start-1 lg:row-start-1 lg:pl-0 ${changeTone(row.deltaCents, side)}`}
          >
            {row.deltaCents === 0
              ? t("noChangeShort")
              : fmt.money(row.deltaCents, { signed: true })}
            <span className="sr-only"> {t("change")}</span>
          </span>
        )}
      </span>
    </button>
  );
}
