"use client";

import { Download, SlidersHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";
import { HeaderActions } from "@/components/shared/HeaderActions";
import { ReportDateControl } from "@/components/shared/ReportDateControl";
import { TrendPeriodToggle } from "@/components/shared/TrendPeriodToggle";
import { useFormatters } from "@/i18n/useFormatters";
import { periodMonthKeys, rangeLabel, type TrendPeriod } from "@/lib/reports";
import { shiftMonthKey } from "@/lib/trends";
import { trendsButton } from "./trends-ui";

export interface TrendsScope {
  period: TrendPeriod;
  month: string;
}

/** One date control for the whole page, beside the title on desktop like every
 * other page. On phones it shares a row with the filters, under the periods. Arrows move by the period shown, so a
 * six-month view steps from January–June to July–December. */
export function TrendsToolbar({
  period,
  month,
  onScopeChange,
  activeFilters,
  onOpenFilters,
  onExport,
}: TrendsScope & {
  onScopeChange: (scope: TrendsScope) => void;
  activeFilters: number;
  onOpenFilters: () => void;
  onExport: () => void;
}) {
  const t = useTranslations("trendsPage");
  const trends = useTranslations("trends");
  const overview = useTranslations("overview");
  const group = useTranslations("groupTrends");
  const fmt = useFormatters();
  const keys = periodMonthKeys(period, month);
  const changeMonth = (next: string) => onScopeChange({ period, month: next });
  const step = period === "6m" ? 6 : 12;
  return (
    <div className="trends-toolbar flex flex-wrap items-center gap-2 lg:gap-3">
      <div className="w-full min-w-0 lg:w-auto">
        <TrendPeriodToggle
          compact
          period={period}
          onChange={(next) => onScopeChange({ period: next, month })}
        />
      </div>
      <HeaderActions>
        <div className="trends-toolbar-dates min-w-0 flex-1 lg:flex-none">
          <ReportDateControl
            mobileSheet
            monthOnly
            fullWidth
            month={month}
            yearly={false}
            onMonthChange={changeMonth}
            onSelect={changeMonth}
            weekStep={
              period === "month"
                ? undefined
                : {
                    label: rangeLabel(keys, fmt.locale),
                    previousLabel: t("previousPeriod"),
                    nextLabel: t("nextPeriod"),
                    onStep: (direction) => changeMonth(shiftMonthKey(month, direction * step)),
                  }
            }
          />
        </div>
      </HeaderActions>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={
          activeFilters
            ? `${t("filterExport")} · ${group("activeFilters", { count: activeFilters })}`
            : t("filterExport")
        }
        onClick={onOpenFilters}
        className={`${trendsButton} relative min-w-11 shrink-0 max-lg:px-0 lg:ml-auto`}
      >
        <SlidersHorizontal size={16} aria-hidden="true" />
        <span className="max-lg:hidden">{overview("reportFilters")}</span>
        {activeFilters > 0 && (
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-meta font-semibold text-onprimary max-lg:absolute max-lg:-right-1 max-lg:-top-1">
            {activeFilters}
          </span>
        )}
      </button>
      <button type="button" onClick={onExport} className={`${trendsButton} max-lg:hidden`}>
        <Download size={16} aria-hidden="true" />
        {trends("exportCsv")}
      </button>
    </div>
  );
}
