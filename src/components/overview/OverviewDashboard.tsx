"use client";
import type { ReactNode } from "react";
import type { CalendarCardLayout } from "@/components/shared/EverydayCalendar";
import { OverviewCardLayout } from "./OverviewCardLayout";
import { useFormatters } from "@/i18n/useFormatters";
import { SkeletonRows } from "@/components/ui/Skeleton";

export interface DashboardMetric {
  label: string;
  cents: number;
  /** Optional decorative icon shown beside the label (a stroked lucide icon). */
  icon?: ReactNode;
}

/** Presentation only: each adapter supplies authorized, already-calculated cents.
 * The budget leads on every screen; metrics are for figures it doesn't cover. */
export function OverviewDashboard({
  metrics = [],
  loading,
  calendar,
  budget,
  merchants,
  insights,
  actions,
}: {
  metrics?: DashboardMetric[];
  loading: boolean;
  calendar: (layout: CalendarCardLayout) => ReactNode;
  budget: ReactNode;
  merchants: ReactNode;
  insights: ReactNode;
  actions?: ReactNode;
}) {
  const fmt = useFormatters();
  return (
    <div data-overview-dashboard className="overview-dashboard">
      {budget}
      {metrics.length > 0 && (
        <div className="dashboard-metrics">
          {metrics.map((metric) => (
            <section
              key={metric.label}
              className="dashboard-card dashboard-metric"
              aria-label={metric.label}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-label font-medium text-muted">{metric.label}</h2>
                {metric.icon && (
                  <span aria-hidden="true" className="shrink-0 text-subtle">
                    {metric.icon}
                  </span>
                )}
              </div>
              {loading ? (
                <SkeletonRows rows={1} className="mt-3" />
              ) : (
                <p className="dashboard-metric-value text-ink">{fmt.money(metric.cents)}</p>
              )}
            </section>
          ))}
        </div>
      )}
      {calendar(({ calendar: dates, recent }) => (
        <OverviewCardLayout
          calendar={dates}
          recent={recent}
          merchants={merchants}
          insights={insights}
        />
      ))}
      {actions && <div className="dashboard-actions">{actions}</div>}
    </div>
  );
}
