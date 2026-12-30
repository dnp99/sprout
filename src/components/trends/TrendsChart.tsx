"use client";

import { useTranslations } from "next-intl";
import type { MoneyFlow } from "@/lib/money-flow";
import type { TrendsPageModel } from "@/lib/trends-page";
import { MoneyFlowChart } from "./MoneyFlowChart";
import { MonthTable } from "./MonthTable";
import { TrendsFlowBars } from "./TrendsFlowBars";
import { TrendsLineChart } from "./TrendsLineChart";
import { FULL_PIE_SLICES, PIE_SLICES } from "./trends-ui";
import { TrendsMonthBars, type SpendingLayers } from "./TrendsMonthBars";
import type { useTrendsLabels } from "./useTrendsLabels";

/** Income becoming spending, both sides by month, or one side over the period. */
export type TrendsChartKind = "flow" | "months" | "side";

export interface TrendsChartProps {
  page: TrendsPageModel;
  labels: ReturnType<typeof useTrendsLabels>;
  /** Both only: what income became. */
  flow: MoneyFlow | null;
  /** Spending over several months only: what each month is made of. */
  spending: SpendingLayers | null;
  categoryName: (key: string, within?: boolean) => string;
  /** Categories opened in the money flow, on the card and in full screen alike. */
  openKeys: string[];
  onOpenKeysChange: (keys: string[]) => void;
  onOpen: (figure: "side" | "other" | "net") => void;
  onOpenCategory: (key: string) => void;
  onOpenMonth: (month: string) => void;
}

/** One chart for both the page and full screen, where it also spells out what
 * the smaller one leaves to a tooltip. */
export function TrendsChart({
  kind,
  full = false,
  page,
  labels,
  flow,
  spending,
  categoryName,
  openKeys,
  onOpenKeysChange,
  onOpen,
  onOpenCategory,
  onOpenMonth,
}: TrendsChartProps & { kind: TrendsChartKind; full?: boolean }) {
  const trends = useTranslations("trends");
  if (kind === "flow")
    return (
      flow && (
        <MoneyFlowChart
          full={full}
          flow={flow}
          nameOf={categoryName}
          openKeys={openKeys}
          onOpenKeysChange={onOpenKeysChange}
          onOpenCategory={onOpenCategory}
          onOpenIncome={() => onOpen("other")}
          onOpenNet={() => onOpen("net")}
        />
      )
    );
  if (kind === "months")
    return (
      page.flow && (
        <>
          <TrendsFlowBars
            points={page.flow}
            summary={page.summary}
            onOpenMonth={onOpenMonth}
            onOpenIncome={() => onOpen("other")}
            onOpenSpending={() => onOpen("side")}
          />
          {full && (
            <MonthTable
              columns={[
                { label: trends("income") },
                { label: trends("spending") },
                { label: trends("net"), signed: true },
              ]}
              rows={page.flow.map((point) => ({
                key: point.key,
                cents: [point.incomeCents, point.spendingCents, point.netCents],
              }))}
            />
          )}
        </>
      )
    );
  if (page.days)
    return (
      <TrendsLineChart
        // A new month or side starts at its own latest day.
        key={`${page.month}:${page.side}`}
        points={page.days}
        showCompare={page.comparison.deltaCents !== null}
        currentLabel={labels.legend.current}
        compareLabel={labels.legend.compare}
        dayLabel={labels.dayLabel}
      />
    );
  const months = page.months ?? [];
  return (
    <>
      <TrendsMonthBars
        points={months}
        spending={spending}
        slices={full ? FULL_PIE_SLICES : PIE_SLICES}
        nameOf={categoryName}
        onOpenMonth={onOpenMonth}
      />
      {full && (
        <MonthTable
          columns={[{ label: trends(page.side === "income" ? "income" : "spending") }]}
          rows={months.map(({ key, cents }) => ({ key, cents: [cents] }))}
        />
      )}
    </>
  );
}
