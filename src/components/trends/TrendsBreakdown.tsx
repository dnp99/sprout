"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { FamilyToggle } from "@/components/shared/budget-tracking/FamilyToggle";
import { EntitySymbol } from "@/components/ui/EntitySymbol";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { useFormatters } from "@/i18n/useFormatters";
import type { TrendsGrouping, TrendsRow, TrendsSide } from "@/lib/trends-page";
import { changeTone } from "./TrendsHero";
import { CHART_INK, trendsCard, trendsFocus } from "./trends-ui";

const INITIAL_ROWS = 6;

/** One list answers both "where did it go" and "what changed", replacing
 * separate category, frequent-place and top-mover cards. */
export function TrendsBreakdown({
  side,
  rows,
  grouping,
  groupings,
  onGroupingChange,
  nameOf,
  emojiOf,
  openFamilies,
  onOpenFamiliesChange,
  onOpen,
}: {
  side: TrendsSide;
  rows: TrendsRow[];
  grouping: TrendsGrouping;
  groupings: { value: TrendsGrouping; label: string }[];
  onGroupingChange: (grouping: TrendsGrouping) => void;
  nameOf: (key: string) => string;
  emojiOf: (key: string) => string | undefined;
  /** Parents whose subcategories are shown. */
  openFamilies: string[];
  onOpenFamiliesChange: (keys: string[]) => void;
  onOpen: (key: string) => void;
}) {
  const t = useTranslations("trendsPage");
  const trends = useTranslations("trends");
  const group = useTranslations("groupTrends");
  const [expanded, setExpanded] = useState(false);
  // Names line up only when at least one row has something to open.
  const families = rows.some((row) => row.parts);
  const title = t(side === "income" ? "whereItCameFrom" : "whereItWent");
  return (
    <section className={trendsCard} data-cozy-surface="peach" aria-label={title}>
      {/* The tabs sit beside the title and drop below it only where they don't fit, as on
          phones or with a group's extra "Paid by". On one line the title's far larger grow
          factor takes the spare room; alone on a second line the tabs fill the card. */}
      <div className="mb-1 flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 className="grow-[9999] text-body font-semibold text-ink">{title}</h2>
        <SegmentedControl
          value={grouping}
          onChange={onGroupingChange}
          label={title}
          options={groupings}
          shape="rounded"
          size="slim"
          className="max-w-full grow"
        />
      </div>
      {!rows.length && (
        <p className="py-4 text-body text-muted">
          {side === "income" ? t("noIncomePeriod") : trends("noSpendingPeriod")}
        </p>
      )}
      <ul className="divide-y divide-edge">
        {(expanded ? rows : rows.slice(0, INITIAL_ROWS)).map((row) => {
          const open = !!row.parts && openFamilies.includes(row.key);
          return (
            <li key={row.key} className="relative">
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
                  className="absolute -left-3 top-0"
                />
              )}
              <BreakdownRow
                row={row}
                side={side}
                name={nameOf(row.key)}
                emoji={emojiOf(row.key)}
                note={
                  grouping === "merchant"
                    ? group("transactionCount", { count: row.count })
                    : `${Math.round(row.pct)}%`
                }
                className={families ? "pl-8" : ""}
                onOpen={() => onOpen(row.key)}
              />
              {open && (
                <ul className="pb-2 pl-8">
                  {row.parts!.map((part) => (
                    <li key={part.key}>
                      <BreakdownRow
                        nested
                        row={part}
                        side={side}
                        // A group's subcategory carries its parent's name, already shown above.
                        name={nameOf(part.key).replace(`${nameOf(row.key)} / `, "")}
                        note={`${Math.round(part.pct)}%`}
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
      {rows.length > INITIAL_ROWS && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
          className={`mt-1 min-h-11 rounded-[8px] px-1.5 text-label font-semibold text-primary hover:bg-track ${trendsFocus}`}
        >
          {group(expanded ? "showLess" : "viewAll", { count: rows.length })}
        </button>
      )}
    </section>
  );
}

/** One amount with its share and change; opens the records behind it. */
function BreakdownRow({
  row,
  side,
  name,
  emoji,
  note,
  nested = false,
  className = "",
  onOpen,
}: {
  row: TrendsRow;
  side: TrendsSide;
  name: string;
  emoji?: string;
  note: string;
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
      className={`-mx-1.5 block min-h-11 w-[calc(100%+12px)] rounded-[8px] px-1.5 text-left hover:bg-track ${nested ? "py-1.5" : "py-2.5"} ${className} ${trendsFocus}`}
    >
      <span className="flex items-baseline justify-between gap-3 text-body">
        <span
          className={`flex min-w-0 items-center gap-1.5 text-ink ${nested ? "" : "font-medium"}`}
        >
          {emoji && (
            <span className="flex shrink-0" aria-hidden="true">
              <EntitySymbol emoji={emoji} size={16} />
            </span>
          )}
          <span className="min-w-0 break-words [overflow-wrap:anywhere]">{name}</span>
        </span>
        <span
          className={`flex shrink-0 items-center gap-0.5 tabular-nums text-ink ${nested ? "font-medium" : "font-semibold"}`}
        >
          {fmt.money(row.cents)}
          <ChevronRight size={14} className="text-muted" aria-hidden="true" />
        </span>
      </span>
      <span className="mt-0.5 flex items-baseline justify-between gap-3 text-meta tabular-nums text-muted">
        <span>{note}</span>
        {row.deltaCents !== null && (
          <span className={`pr-4 font-medium ${changeTone(row.deltaCents, side)}`}>
            {row.deltaCents === 0
              ? t("noChangeShort")
              : fmt.money(row.deltaCents, { signed: true })}
            <span className="sr-only"> {t("change")}</span>
          </span>
        )}
      </span>
      {!nested && (
        <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-track">
          <span
            className="block h-full rounded-full"
            style={{ width: `${row.pct}%`, background: CHART_INK }}
          />
        </span>
      )}
    </button>
  );
}
