"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { pieSlices } from "@/lib/pie-slices";
import type { TrendsGrouping } from "@/lib/trends-page";
import { BreakdownList, type BreakdownListProps } from "./BreakdownList";
import { ExpandButton } from "./ExpandButton";
import { SpendingPie } from "./SpendingPie";
import { PIE_SLICES, trendsCard, trendsFocus } from "./trends-ui";
import { useRingPick } from "./useRingPick";

/** The rows shown first are the ones with a slice of their own. */
const INITIAL_ROWS = PIE_SLICES;

/** One list answers both "where did it go" and "what changed", replacing
 * separate category, frequent-place and top-mover cards. */
export function TrendsBreakdown({
  list,
  totalCents,
  groupings,
  onGroupingChange,
  onExpand,
}: {
  list: Omit<BreakdownListProps, "slices" | "linkRow">;
  totalCents: number;
  groupings: { value: TrendsGrouping; label: string }[];
  onGroupingChange: (grouping: TrendsGrouping) => void;
  /** Opens the ring in full screen. */
  onExpand: () => void;
}) {
  const { side, rows, grouping, nameOf, onOpen } = list;
  const t = useTranslations("trendsPage");
  const trends = useTranslations("trends");
  const group = useTranslations("groupTrends");
  const [expanded, setExpanded] = useState(false);
  const slices = side === "spending" ? pieSlices(rows, PIE_SLICES) : [];
  const { pick, linkRow } = useRingPick(slices);
  // One full circle would say nothing.
  const pie = slices.length > 1;
  const title = t(side === "income" ? "whereItCameFrom" : "whereItWent");
  return (
    <section className={`${trendsCard} lg:relative`} data-cozy-surface="peach" aria-label={title}>
      {/* The tabs sit beside the title and drop below it only where they don't fit, as on
          phones or with a group's extra "Paid by". On one line the title's far larger grow
          factor takes the spare room; alone on a second line the tabs fill the card. */}
      <div className={`mb-1 flex flex-wrap items-center gap-x-3 gap-y-2 ${pie ? "lg:pr-10" : ""}`}>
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
      {/* Desktop sets the ring beside its list, so colours match at a glance. */}
      <div className={pie ? "lg:grid lg:grid-cols-[2fr_3fr] lg:items-start lg:gap-8" : ""}>
        {pie && (
          <div className="relative lg:static">
            <SpendingPie
              slices={slices}
              totalCents={totalCents}
              nameOf={nameOf}
              onOpen={onOpen}
              pick={pick}
            />
            {/* In the card's corner on desktop, like the other charts' buttons. */}
            <ExpandButton
              chart={title}
              onClick={onExpand}
              className="absolute -right-2.5 top-0 lg:right-2 lg:top-[18px]"
            />
          </div>
        )}
        <div className="min-w-0">
          <BreakdownList
            {...list}
            rows={expanded ? rows : rows.slice(0, INITIAL_ROWS)}
            slices={pie ? PIE_SLICES : 0}
            linkRow={pie ? linkRow : undefined}
          />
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
        </div>
      </div>
    </section>
  );
}
