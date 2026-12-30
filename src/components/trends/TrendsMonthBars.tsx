"use client";

import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import { buildMoneyAxis } from "@/lib/chart-axis";
import type { TrendsMonthPoint } from "@/lib/trends-page";
import { MonthBar, MonthChart } from "./MonthChart";
import { CHART_INK, MIN_AXIS_CENTS } from "./trends-ui";

/** One bar per month for the side on screen. */
export function TrendsMonthBars({
  points,
  onOpenMonth,
}: {
  points: TrendsMonthPoint[];
  onOpenMonth: (month: string) => void;
}) {
  const t = useTranslations("trendsPage");
  const fmt = useFormatters();
  const axis = buildMoneyAxis(
    Math.max(MIN_AXIS_CENTS, ...points.map((point) => point.cents)),
    2,
    fmt.locale,
  );
  return (
    <MonthChart
      axis={axis}
      label={t("chartByMonth")}
      onOpenMonth={onOpenMonth}
      columns={points.map(({ key, cents }) => {
        const month = fmt.monthKey(key);
        const heightPct = (Math.max(0, cents) / axis.maxCents) * 100;
        return {
          key,
          name: t("openMonth", { month, amount: fmt.money(cents) }),
          tip: `${month} · ${fmt.money(cents)}`,
          topPct: heightPct,
          mark: <MonthBar heightPct={heightPct} background={CHART_INK} />,
        };
      })}
    />
  );
}
