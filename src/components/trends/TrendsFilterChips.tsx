"use client";

import { useTranslations } from "next-intl";
import { Pill } from "@/components/ui/Pill";
import { useFormatters } from "@/i18n/useFormatters";
import type { SpendingPayer } from "@/lib/overview-insights";
import type { TrendPeriod } from "@/lib/reports";
import { activeFilters, DEFAULT_TRENDS_FILTERS, type TrendsFilters } from "@/lib/trends-page";
import { trendsFocus } from "./trends-ui";

/** What narrows the page, in words, each removable without opening the dialog.
 * They wrap rather than scroll, so no filter is ever out of sight. */
export function TrendsFilterChips({
  filters,
  period,
  month,
  categoryName,
  payers,
  onChange,
}: {
  filters: TrendsFilters;
  period: TrendPeriod;
  month: string;
  categoryName: string;
  payers?: SpendingPayer[];
  onChange: (filters: TrendsFilters) => void;
}) {
  const t = useTranslations("trendsPage");
  const txns = useTranslations("txns");
  const fmt = useFormatters();
  const active = activeFilters(filters, period, month);
  if (!active.length) return null;
  const labelOf = (key: keyof TrendsFilters) => {
    if (key === "category") return categoryName;
    if (key === "payer")
      return t("chipPayer", {
        name: payers?.find((row) => row.id === filters.payer)?.name ?? filters.payer,
      });
    if (key === "throughDate")
      return t("chipThrough", {
        date: fmt.shortDate(new Date(`${filters.throughDate}T12:00:00Z`)),
      });
    return t(filters.compare === "average" ? "chipAverage" : "chipLastYear");
  };
  return (
    <div className="pill-row flex flex-wrap items-center" data-trends-chips>
      {active.map((key) => {
        const label = labelOf(key);
        return (
          <Pill
            key={key}
            removable
            aria-label={txns("removeFilter", { label })}
            onClick={() => onChange({ ...filters, [key]: DEFAULT_TRENDS_FILTERS[key] })}
          >
            {/* A pill's tight line height would clip a truncated g or y. */}
            <span className="truncate leading-normal">{label}</span>
          </Pill>
        );
      })}
      {active.length > 1 && (
        <button
          type="button"
          onClick={() => onChange(DEFAULT_TRENDS_FILTERS)}
          className={`pill-clear relative px-1 text-muted underline ${trendsFocus}`}
        >
          {txns("clearFilters")}
        </button>
      )}
    </div>
  );
}
