"use client";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { CalendarCardLayout } from "@/components/shared/EverydayCalendar";
import { OverviewCardLayout } from "./OverviewCardLayout";

/** Presentation only: each adapter supplies authorized, already-calculated cents.
 * The budget leads on every screen. With room for two columns, Frequent spots sits
 * beside it, also when it is empty: it then explains itself, and nothing moves later. */
export function OverviewDashboard({
  note,
  calendar,
  budget,
  merchants,
  insights,
  actions,
}: {
  /** An occasional line above everything else. Personal only. */
  note?: ReactNode;
  calendar: (layout: CalendarCardLayout) => ReactNode;
  budget: ReactNode;
  merchants: ReactNode;
  insights: ReactNode;
  actions?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [columns, setColumns] = useState(false);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    // A calendar needs 420px; switching by viewport alone squeezes it beside
    // the persistent sidebar or inside the tablet's centered phone shell.
    const measure = () => setColumns(element.getBoundingClientRect().width >= 856);
    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(element);
    return () => observer?.disconnect();
  }, []);
  return (
    <div ref={ref} data-overview-dashboard className="overview-dashboard">
      {note}
      {/* The budget keeps its place in the tree, so resizing never resets it. */}
      <div className="dashboard-lead" data-dashboard-columns={columns ? 2 : 1}>
        {budget}
        {columns && <div data-dashboard-slot="merchants">{merchants}</div>}
      </div>
      {calendar(({ calendar: dates, recent }) => (
        <OverviewCardLayout
          columns={columns}
          calendar={dates}
          recent={recent}
          merchants={columns ? null : merchants}
          insights={insights}
        />
      ))}
      {actions && <div className="dashboard-actions">{actions}</div>}
    </div>
  );
}
