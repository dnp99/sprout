"use client";

import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import { rangeLabel } from "@/lib/reports";
import type { TrendsPageModel } from "@/lib/trends-page";

/** Every localized period name on the page, so the headline, legend and
 * dialogs always describe the same window in the same words. */
export function useTrendsLabels(page: TrendsPageModel) {
  const t = useTranslations("trendsPage");
  const trends = useTranslations("trends");
  const fmt = useFormatters();
  const { comparison, month, period, keys, side } = page;
  const nameOf = (window: string[]) =>
    window.length === 1 ? fmt.monthKey(window[0]) : rangeLabel(window, fmt.locale);
  const range = nameOf(keys);
  const compareWindow = comparison.windows[0];
  const compareName = comparison.averaged ? t("sixMonthAverage") : nameOf(compareWindow);

  const dayLabel = (day: number, key = month) =>
    fmt.shortDate(new Date(`${key}-${String(day).padStart(2, "0")}T12:00:00Z`));

  // "So far" would be untrue once the total includes records dated later on.
  const headline = !page.live
    ? t(side === "income" ? "incomeIn" : "spentIn", { period: range })
    : page.future.count
      ? trends(side === "income" ? "totalIncome" : "totalSpending")
      : t(side === "income" ? "incomeSoFar" : "spentSoFar");

  // Short month names keep the chart's readout on one phone line; the year
  // appears only when the two months would otherwise look the same.
  const sameYear = compareWindow[0].slice(0, 4) === month.slice(0, 4);
  const short = (key: string) =>
    sameYear || comparison.averaged
      ? fmt.shortMonthKey(key)
      : fmt.shortMonthYear(new Date(`${key}-01T12:00:00Z`));
  const legend = {
    current: short(month),
    compare: comparison.averaged ? compareName : short(compareWindow[0]),
  };

  return { range, dayLabel, headline, legend, delta: deltaText(), kept };

  /** What the net means against income, for the Both view. */
  function kept(groupLedger: boolean): string {
    const { incomeCents, netCents, savingsRatePct } = page.summary;
    const ledger = groupLedger ? "group" : "personal";
    if (incomeCents === 0 || savingsRatePct === null) return t("noIncomeRecorded");
    return netCents < 0
      ? t("overIncome", { ledger, amount: fmt.money(-netCents) })
      : t("keptShare", { ledger, percent: savingsRatePct });
  }

  function deltaText(): string {
    if (comparison.deltaCents === null)
      return comparison.averaged
        ? t("noComparisonAverage")
        : t("noComparison", { period: compareName });
    const values = {
      direction: comparison.deltaCents < 0 ? "less" : comparison.deltaCents > 0 ? "more" : "same",
      amount: fmt.money(Math.abs(comparison.deltaCents)),
    };
    const day = comparison.cutoffDay;
    if (comparison.averaged)
      return day === null ? t("deltaAverage", values) : t("deltaAverageByDate", { ...values, day });
    if (day === null) return t("deltaPeriod", { ...values, period: compareName });
    const last = compareWindow[compareWindow.length - 1];
    if (period !== "month") {
      // A range that is still running is matched up to the same day.
      const [year, monthNumber] = last.split("-").map(Number);
      const end = new Date(Date.UTC(year, monthNumber - 1, clampDay(last, day), 12));
      const span = new Intl.DateTimeFormat(fmt.locale, {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      }).formatRange(new Date(`${compareWindow[0]}-01T12:00:00Z`), end);
      return t("deltaPeriod", { ...values, period: span });
    }
    const iso = `${last}-${String(clampDay(last, day)).padStart(2, "0")}T12:00:00Z`;
    // Name the year only when it is not the one on screen.
    const date =
      last.slice(0, 4) === month.slice(0, 4)
        ? fmt.shortDate(new Date(iso))
        : fmt.txnSearchDate(iso);
    return t("deltaByDate", { ...values, date });
  }
}

/** February has no 30th: a longer month compares with the shorter one's end. */
function clampDay(key: string, day: number): number {
  const [year, month] = key.split("-").map(Number);
  return Math.min(day, new Date(Date.UTC(year, month, 0)).getUTCDate());
}
