"use client";

import { ArrowDown, ArrowUp, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { useFormatters } from "@/i18n/useFormatters";
import type { CashFlowSummary } from "@/lib/cash-flow";
import type { TrendsSide, TrendsView } from "@/lib/trends-page";
import { ExpandButton } from "./ExpandButton";
import { TrendsChart, type TrendsChartKind, type TrendsChartProps } from "./TrendsChart";
import { trendsCard, trendsFocus } from "./trends-ui";

/** Less spending and more income are both good news; colour follows meaning,
 * while the arrow and words keep direction clear without colour. */
export function changeTone(deltaCents: number, side: TrendsSide): string {
  if (deltaCents === 0) return "text-muted";
  return deltaCents < 0 === (side === "spending") ? "text-green" : "text-danger";
}

/** Names a chart in the card, beside the button that enlarges it. */
function ChartTitle({
  text,
  onExpand,
  divided = false,
}: {
  text: string;
  onExpand: () => void;
  /** Separates it from the chart above. */
  divided?: boolean;
}) {
  return (
    <div
      className={`mt-2 flex items-center justify-between gap-2 ${divided ? "border-t border-edge pt-2" : ""}`}
    >
      <h3 className="text-label font-semibold text-ink">{text}</h3>
      <ExpandButton chart={text} onClick={onExpand} className="-mr-2.5" />
    </div>
  );
}

/** What the net is made of, on one line. */
function SideTotals({
  summary,
  onOpen,
}: {
  summary: CashFlowSummary;
  onOpen: TrendsChartProps["onOpen"];
}) {
  const trends = useTranslations("trends");
  const fmt = useFormatters();
  return (
    <div className="-mx-1.5 flex flex-wrap gap-x-3 text-label text-muted" data-side-totals>
      {(
        [
          ["income", summary.incomeCents, "other"],
          ["spending", summary.expenseCents, "side"],
        ] as const
      ).map(([side, cents, figure]) => (
        <button
          key={side}
          type="button"
          aria-haspopup="dialog"
          onClick={() => onOpen(figure)}
          className={`flex min-h-11 items-center gap-1.5 rounded-[8px] px-1.5 hover:bg-track ${trendsFocus}`}
        >
          {trends(side)}
          <span className="font-semibold tabular-nums text-ink">{fmt.money(cents)}</span>
        </button>
      ))}
    </div>
  );
}

/** The page's answer first: how much, and how that compares. */
export function TrendsHero({
  chart,
  view,
  comparable,
  onSideChange,
  onExpand,
}: {
  /** What the charts need, here and in full screen. */
  chart: TrendsChartProps;
  view: TrendsView;
  /** Whether income and spending can be set against each other here. */
  comparable: boolean;
  onSideChange: (side: TrendsView) => void;
  onExpand: (chart: TrendsChartKind) => void;
}) {
  const { page, labels, onOpen } = chart;
  const t = useTranslations("trendsPage");
  const trends = useTranslations("trends");
  const fmt = useFormatters();
  const { comparison, side } = page;
  const delta = comparison.deltaCents;
  const both = view === "both";
  const headline = both ? t("netIn", { period: labels.range }) : labels.headline;
  const total = both
    ? fmt.money(page.summary.netCents, { signed: true })
    : fmt.money(page.totalCents);
  const DeltaIcon = delta && delta < 0 ? ArrowDown : ArrowUp;
  // An empty grid says nothing that "$0" hasn't already said.
  const charted = page.days
    ? page.days.some((day) => day.currentCents || day.compareCents)
    : page.months?.some((month) => month.cents);
  return (
    <section className={trendsCard} data-cozy-surface="mint" aria-label={headline}>
      {/* The amount has its own row on phones, so a long total never pushes the
          switch between itself and the comparison that explains it. */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 lg:items-start">
        <span className="text-label font-medium text-muted" aria-hidden="true">
          {headline}
        </span>
        <SegmentedControl
          value={view}
          onChange={onSideChange}
          label={t("show")}
          options={[
            ...(comparable ? [{ value: "both" as const, label: t("both") }] : []),
            { value: "spending", label: trends("spending") },
            { value: "income", label: trends("income") },
          ]}
          shape="rounded"
          size="slim"
          // Three choices leave no room beside the period on a phone.
          className={`lg:row-span-2 ${comparable ? "max-lg:order-first max-lg:col-span-2 max-lg:mb-1.5 max-lg:w-full" : ""}`}
        />
        <button
          type="button"
          aria-haspopup="dialog"
          aria-label={`${headline} ${total}`}
          onClick={() => onOpen(both ? "net" : "side")}
          className={`-mx-1.5 flex min-h-11 min-w-0 items-center gap-1 justify-self-start rounded-[8px] px-1.5 text-left text-[28px] font-bold leading-tight tracking-[-.02em] tabular-nums text-ink hover:bg-track max-lg:col-span-2 lg:text-[32px] ${trendsFocus}`}
        >
          <span className="min-w-0 [overflow-wrap:anywhere]">{total}</span>
          <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden="true" />
        </button>
      </div>
      {both ? (
        <SideTotals summary={page.summary} onOpen={onOpen} />
      ) : (
        <div className="flex items-center gap-2">
          <p
            className={`flex min-w-0 flex-1 items-start gap-1 text-body font-medium ${delta === null ? "text-muted" : changeTone(delta, side)}`}
            data-trends-delta
          >
            {!!delta && (
              <DeltaIcon
                size={15}
                strokeWidth={2.5}
                className="mt-[3px] shrink-0"
                aria-hidden="true"
              />
            )}
            {labels.delta}
          </p>
          {charted && (
            <ExpandButton chart={headline} onClick={() => onExpand("side")} className="-mr-2.5" />
          )}
        </div>
      )}
      {both ? (
        <>
          <ChartTitle text={t("chartMoneyFlow")} onExpand={() => onExpand("flow")} />
          <TrendsChart kind="flow" {...chart} />
          {/* A single month runs day by day where a range runs month by month. */}
          {page.days && charted && (
            <>
              <ChartTitle divided text={t("chartDays")} onExpand={() => onExpand("side")} />
              <TrendsChart kind="side" {...chart} />
            </>
          )}
          {page.flow && (
            <>
              <ChartTitle divided text={t("chartMonths")} onExpand={() => onExpand("months")} />
              <TrendsChart kind="months" {...chart} />
            </>
          )}
        </>
      ) : (
        charted && <TrendsChart kind="side" {...chart} />
      )}
      {!both && page.future.count > 0 && (
        <p className="mt-2 text-meta text-muted">
          {t("futureAmount", { amount: fmt.money(page.future.cents) })}
        </p>
      )}
    </section>
  );
}
