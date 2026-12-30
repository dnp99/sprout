"use client";

import { ArrowDown, ArrowUp, ChevronRight } from "lucide-react";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { useFormatters } from "@/i18n/useFormatters";
import type { MoneyFlow } from "@/lib/money-flow";
import type { TrendsPageModel, TrendsSide, TrendsView } from "@/lib/trends-page";
import { MoneyFlowChart } from "./MoneyFlowChart";
import { TrendsFlowBars } from "./TrendsFlowBars";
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
  view,
  comparable,
  flow,
  categoryName,
  groupLedger,
  onSideChange,
  onOpen,
  onOpenCategory,
  onOpenMonth,
}: {
  page: TrendsPageModel;
  labels: ReturnType<typeof useTrendsLabels>;
  view: TrendsView;
  /** Whether income and spending can be set against each other here. */
  comparable: boolean;
  /** Both only: what income became. */
  flow: MoneyFlow | null;
  categoryName: (key: string) => string;
  groupLedger: boolean;
  onSideChange: (side: TrendsView) => void;
  onOpen: (figure: "side" | "other" | "net") => void;
  onOpenCategory: (key: string) => void;
  onOpenMonth: (month: string) => void;
}) {
  const t = useTranslations("trendsPage");
  const trends = useTranslations("trends");
  const fmt = useFormatters();
  const [bothChart, setBothChart] = useState<"months" | "flow">("months");
  const { comparison, side } = page;
  const delta = comparison.deltaCents;
  const both = view === "both";
  const headline = both ? t("netIn", { period: labels.range }) : labels.headline;
  const total = both
    ? fmt.money(page.summary.netCents, { signed: true })
    : fmt.money(page.totalCents);
  const DeltaIcon = delta && delta < 0 ? ArrowDown : ArrowUp;
  // An empty grid says nothing that "$0" hasn't already said.
  // Without income there is nothing to flow; one month has no bars to compare.
  const flowable = !!flow && flow.incomeCents > 0;
  const showFlow = flowable && (!page.flow || bothChart === "flow");
  const charted = both
    ? showFlow || page.flow?.some((month) => month.incomeCents || month.spendingCents)
    : page.days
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
            { value: "spending", label: trends("spending") },
            { value: "income", label: trends("income") },
            ...(comparable ? [{ value: "both" as const, label: t("both") }] : []),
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
      <p
        className={`flex items-start gap-1 text-body font-medium ${both || delta === null ? "text-muted" : changeTone(delta, side)}`}
        data-trends-delta
      >
        {!both && !!delta && (
          <DeltaIcon size={15} strokeWidth={2.5} className="mt-[3px] shrink-0" aria-hidden="true" />
        )}
        {both ? labels.kept(groupLedger) : labels.delta}
      </p>
      {both && page.flow && flowable && (
        <SegmentedControl
          value={bothChart}
          onChange={setBothChart}
          label={t("chartKind")}
          options={[
            { value: "months", label: t("chartMonths") },
            { value: "flow", label: t("chartMoneyFlow") },
          ]}
          shape="rounded"
          size="slim"
          className="mt-3 max-lg:w-full lg:w-fit"
        />
      )}
      {!charted ? null : showFlow && flow ? (
        <MoneyFlowChart
          flow={flow}
          nameOf={categoryName}
          onOpenCategory={onOpenCategory}
          onOpenIncome={() => onOpen("other")}
          onOpenNet={() => onOpen("net")}
        />
      ) : both ? (
        <TrendsFlowBars
          points={page.flow ?? []}
          summary={page.summary}
          onOpenMonth={onOpenMonth}
          onOpenIncome={() => onOpen("other")}
          onOpenSpending={() => onOpen("side")}
        />
      ) : page.days ? (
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
      {!both && page.future.count > 0 && (
        <p className="mt-2 text-meta text-muted">
          {t("futureAmount", { amount: fmt.money(page.future.cents) })}
        </p>
      )}
    </section>
  );
}
