"use client";
import type { ReactNode } from "react";
import type { CalendarCardLayout } from "@/components/shared/EverydayCalendar";
import { OverviewCardLayout } from "./OverviewCardLayout";
import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import { SkeletonRows } from "@/components/ui/Skeleton";

export interface DashboardMetric {
  label: string;
  cents: number | null;
  tone?: "positive" | "negative";
  /** Optional month-over-month change chip beside the headline value. The tone is
   * decided by the adapter (e.g. falling spend is "positive"), not by the sign. */
  delta?: { label: string; tone: "positive" | "negative" | "muted" } | null;
  /** Optional supporting line under the value (e.g. net cash flow, savings rate). */
  sub?: ReactNode;
  /** Optional decorative icon shown beside the label (a stroked lucide icon). */
  icon?: ReactNode;
}

/** Label + optional decorative icon, shared by both metric variants. */
function MetricHeader({ label, icon }: { label: string; icon?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h2 className="text-label font-medium text-muted">{label}</h2>
      {icon && (
        <span aria-hidden="true" className="shrink-0 text-subtle">
          {icon}
        </span>
      )}
    </div>
  );
}

const toneClass = (tone?: "positive" | "negative") =>
  tone === "positive" ? "text-green" : tone === "negative" ? "text-danger" : "text-ink";

const deltaToneClass = (tone: "positive" | "negative" | "muted") =>
  tone === "positive" ? "text-green" : tone === "negative" ? "text-danger" : "text-muted";

/** Presentation only: each adapter supplies authorized, already-calculated cents.
 * `metricsVariant` picks the compact KPI grid (default, used by Group) or the
 * two-card hero row with deltas and sublines (Personal). */
export function OverviewDashboard({
  period,
  metrics,
  metricsVariant = "grid",
  loading,
  calendar,
  budget,
  merchants,
  insights,
  actions,
  frequentSpotsFirst,
  leadBudget = false,
}: {
  period: string;
  metrics: DashboardMetric[];
  metricsVariant?: "grid" | "hero";
  loading: boolean;
  calendar: (layout: CalendarCardLayout) => ReactNode;
  budget: ReactNode;
  merchants: ReactNode;
  insights: ReactNode;
  actions?: ReactNode;
  frequentSpotsFirst?: boolean;
  /** Phones open with the money left instead of reaching it after the calendar. */
  leadBudget?: boolean;
}) {
  const t = useTranslations("dashboard"),
    fmt = useFormatters();
  return (
    <div data-overview-dashboard className="overview-dashboard">
      <p className="text-meta text-muted">{t("snapshot", { period })}</p>
      {leadBudget && budget}
      {metricsVariant === "hero" ? (
        <div className="dashboard-hero-metrics">
          {metrics.map((metric) => (
            <section
              key={metric.label}
              className="dashboard-card dashboard-hero-metric"
              aria-label={metric.label}
            >
              <MetricHeader label={metric.label} icon={metric.icon} />
              {loading ? (
                <SkeletonRows rows={2} className="mt-3" />
              ) : (
                <>
                  <div className="dashboard-hero-headline">
                    <p className={`dashboard-budget-value ${toneClass(metric.tone)}`}>
                      {metric.cents === null ? t("notSet") : fmt.money(metric.cents)}
                    </p>
                    {metric.delta && (
                      <span className={`text-meta ${deltaToneClass(metric.delta.tone)}`}>
                        {metric.delta.label}
                      </span>
                    )}
                  </div>
                  {metric.sub && <div className="text-meta text-muted">{metric.sub}</div>}
                </>
              )}
            </section>
          ))}
        </div>
      ) : (
        <div className="dashboard-metrics">
          {metrics.map((metric) => (
            <section
              key={metric.label}
              className="dashboard-card dashboard-metric"
              aria-label={metric.label}
            >
              <MetricHeader label={metric.label} icon={metric.icon} />
              {loading ? (
                <SkeletonRows rows={1} className="mt-3" />
              ) : (
                <p className={`dashboard-metric-value ${toneClass(metric.tone)}`}>
                  {metric.cents === null ? t("notSet") : fmt.money(metric.cents)}
                </p>
              )}
            </section>
          ))}
        </div>
      )}
      {calendar(({ calendar: dates, recent }) => (
        <OverviewCardLayout
          calendar={dates}
          recent={recent}
          budget={leadBudget ? null : budget}
          merchants={merchants}
          insights={insights}
          frequentSpotsFirst={frequentSpotsFirst}
        />
      ))}
      {actions && <div className="dashboard-actions">{actions}</div>}
    </div>
  );
}
