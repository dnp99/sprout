import type { ReactNode } from "react";

/** Mobile order is DOM order, not CSS-only ordering. The calendar controller
 * lives above this composition; only its presentational cards move between
 * stacks. OverviewDashboard measures the content area and decides the columns. */
export function OverviewCardLayout({
  columns,
  calendar,
  recent,
  merchants,
  insights,
}: {
  columns: boolean;
  calendar: ReactNode;
  /** Null in a quiet month with no earlier records. */
  recent: ReactNode;
  /** Null while Frequent spots sits beside the budget. */
  merchants: ReactNode;
  /** Null in a quiet month. */
  insights: ReactNode;
}) {
  const slots = {
    calendar: (
      <div key="calendar" data-dashboard-slot="calendar">
        {calendar}
      </div>
    ),
    recent: recent && (
      <div key="recent" data-dashboard-slot="recent">
        {recent}
      </div>
    ),
    merchants: merchants && (
      <div key="merchants" data-dashboard-slot="merchants">
        {merchants}
      </div>
    ),
    insights: insights && (
      <div key="insights" data-dashboard-slot="insights">
        {insights}
      </div>
    ),
  };
  return (
    <div className="dashboard-layout" data-dashboard-columns={columns ? 2 : 1}>
      {columns ? (
        <>
          <div className="dashboard-column">
            {slots.calendar}
            {slots.insights}
            {slots.merchants}
          </div>
          <div className="dashboard-column">{slots.recent}</div>
        </>
      ) : (
        <>
          {slots.calendar}
          {slots.recent}
          {slots.insights}
          {slots.merchants}
        </>
      )}
    </div>
  );
}
