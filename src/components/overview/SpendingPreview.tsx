"use client";
import { ledgerNow } from "@/lib/calendar";
import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import { buildOverviewInsights, type SpendingRecord } from "@/lib/overview-insights";
import type { Category } from "@/lib/types";
import { EntitySymbol } from "@/components/ui/EntitySymbol";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { DashboardCard } from "./DashboardCard";

const MAX_ROWS = 4;

/** Same comparison/refund engine as detailed analysis. The explicit month-end
 * cutoff matches Overview's full-month totals, including future-dated records. */
export function SpendingPreview({
  transactions,
  categories,
  month,
  loading,
  onExplore,
}: {
  transactions: SpendingRecord[];
  categories: Category[];
  month: string;
  loading: boolean;
  onExplore: () => void;
}) {
  const t = useTranslations("dashboard"),
    o = useTranslations("overview"),
    fmt = useFormatters();
  const model = useMemo(() => {
    const [year, m] = month.split("-").map(Number);
    const throughDate = new Date(Date.UTC(year, m, 0)).toISOString().slice(0, 10);
    return buildOverviewInsights(
      transactions,
      categories,
      month,
      "month-vs-last-month",
      undefined,
      ledgerNow(),
      { throughDate },
    );
  }, [transactions, categories, month]);
  return (
    <DashboardCard
      title={t("whereItWent")}
      action={
        <button type="button" onClick={onExplore} className="dashboard-text-link">
          {t("seeTrends")}
        </button>
      }
    >
      {loading ? (
        <SkeletonRows rows={4} />
      ) : !model.slices.length ? (
        <p className="text-body text-muted">{t("noSpending")}</p>
      ) : (
        <ul className="grid gap-3">
          {model.slices.slice(0, MAX_ROWS).map((row) => (
            <li key={row.id} className="min-w-0">
              <div className="mb-1.5 flex items-baseline justify-between gap-3 text-body">
                <span className="flex min-w-0 items-center gap-2">
                  <EntitySymbol emoji={row.emoji} size={16} />
                  <span className="min-w-0 truncate font-medium">
                    {row.name ?? o("categoryUncategorized")}
                  </span>
                </span>
                <span className="shrink-0 tabular-nums">
                  <span className="mr-2 text-meta text-muted">{Math.round(row.percent)}%</span>
                  <span className="font-semibold">{fmt.money(row.currentCents)}</span>
                </span>
              </div>
              <ProgressBar percent={row.percent} color="var(--primary-outline)" />
            </li>
          ))}
        </ul>
      )}
      {!loading && model.rows.some((row) => row.currentCents < 0) && (
        <p className="mt-3 text-meta text-muted">{t("creditsHint")}</p>
      )}
    </DashboardCard>
  );
}
