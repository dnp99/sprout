"use client";

import { ArrowDown, ArrowUp, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { useFormatters } from "@/i18n/useFormatters";
import type { TrendsPageModel, TrendsSide } from "@/lib/trends-page";
import { TrendsLineChart } from "./TrendsLineChart";
import { TrendsMonthBars } from "./TrendsMonthBars";
import { trendsCard, trendsFocus } from "./trends-ui";
import type { useTrendsLabels } from "./useTrendsLabels";

/** Less spending and more income are both good news; colour follows meaning,
 * while the arrow and words keep direction clear without colour. */
export function changeTone(deltaCents: number, side: TrendsSide): string {
  if (deltaCents === 0) return "text-muted";
  return deltaCents < 0 === (side === "spending") ? "text-green" : "text-danger";
}

/** The page's answer first: how much, and how that compares. */
export function TrendsHero({
  page,
  labels,
  onSideChange,
  onOpenTotal,
  onOpenMonth,
}: {
  page: TrendsPageModel;
  labels: ReturnType<typeof useTrendsLabels>;
  onSideChange: (side: TrendsSide) => void;
  onOpenTotal: () => void;
  onOpenMonth: (month: string) => void;
}) {
  const t = useTranslations("trendsPage");
  const trends = useTranslations("trends");
  const fmt = useFormatters();
  const { comparison, side } = page;
  const delta = comparison.deltaCents;
  const DeltaIcon = delta && delta < 0 ? ArrowDown : ArrowUp;
  // An empty grid says nothing that "$0" hasn't already said.
  const charted = page.days
    ? page.days.some((day) => day.currentCents || day.compareCents)
    : page.months?.some((month) => month.cents);
  return (
    <section className={trendsCard} data-cozy-surface="mint" aria-label={labels.headline}>
      {/* The amount has its own row on phones, so a long total never pushes the
          switch between itself and the comparison that explains it. */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 lg:items-start">
        <span className="text-label font-medium text-muted" aria-hidden="true">
          {labels.headline}
        </span>
        <SegmentedControl
          value={side}
          onChange={onSideChange}
          label={t("show")}
          options={[
            { value: "spending", label: trends("spending") },
            { value: "income", label: trends("income") },
          ]}
          shape="rounded"
          size="compact"
          className="lg:row-span-2"
        />
        <button
          type="button"
          aria-haspopup="dialog"
          aria-label={`${labels.headline} ${fmt.money(page.totalCents)}`}
          onClick={onOpenTotal}
          className={`-mx-1.5 flex min-h-11 min-w-0 items-center gap-1 justify-self-start rounded-[8px] px-1.5 text-left text-[28px] font-bold leading-tight tracking-[-.02em] tabular-nums text-ink hover:bg-track max-lg:col-span-2 lg:text-[32px] ${trendsFocus}`}
        >
          <span className="min-w-0 [overflow-wrap:anywhere]">{fmt.money(page.totalCents)}</span>
          <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden="true" />
        </button>
      </div>
      <p
        className={`flex items-start gap-1 text-body font-medium ${delta === null ? "text-muted" : changeTone(delta, side)}`}
        data-trends-delta
      >
        {!!delta && (
          <DeltaIcon size={15} strokeWidth={2.5} className="mt-[3px] shrink-0" aria-hidden="true" />
        )}
        {labels.delta}
      </p>
      {!charted ? null : page.days ? (
        <TrendsLineChart
          // A new month or side starts at its own latest day.
          key={`${page.month}:${side}`}
          points={page.days}
          showCompare={delta !== null}
          currentLabel={labels.legend.current}
          compareLabel={labels.legend.compare}
          dayLabel={labels.dayLabel}
        />
      ) : (
        <TrendsMonthBars points={page.months ?? []} onOpenMonth={onOpenMonth} />
      )}
      {(page.pace || page.future.count > 0) && (
        <p className="mt-2 text-meta text-muted">
          {page.future.count > 0 && t("futureAmount", { amount: fmt.money(page.future.cents) })}{" "}
          {page.pace && t("paceEstimate", { amount: fmt.money(page.pace.projectedExpenseCents) })}
        </p>
      )}
    </section>
  );
}
