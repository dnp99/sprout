"use client";
import type { ReactNode } from "react";
import type { CalendarCardLayout } from "@/components/shared/EverydayCalendar";
import { OverviewCardLayout } from "./OverviewCardLayout";

/** Presentation only: each adapter supplies authorized, already-calculated cents.
 * The budget leads on every screen. */
export function OverviewDashboard({
  calendar,
  budget,
  merchants,
  insights,
  actions,
}: {
  calendar: (layout: CalendarCardLayout) => ReactNode;
  budget: ReactNode;
  merchants: ReactNode;
  insights: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div data-overview-dashboard className="overview-dashboard">
      {budget}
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
