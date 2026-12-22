"use client";
import { useState } from "react";
import { localCalendarDate } from "@/lib/calendar";
import { dayHeadings, UPCOMING, type DayHeading, type DayRow } from "@/lib/transactions/day-groups";

export interface LedgerDays {
  today: string;
  headings: Map<string, DayHeading>;
  upcomingOpen: boolean;
  /** Absent while Upcoming has to stay open. */
  toggleUpcoming?: () => void;
}

/** Day headings for a transaction list, or null when it isn't in date
 * order. Upcoming starts collapsed so the list opens on what has happened. It
 * stays open while selecting on a phone, whenever it holds a selected record (so
 * Select all never picks unseen ones), and when there is nothing else to show. */
export function useLedgerDays(
  shown: DayRow[],
  all: DayRow[],
  {
    byDate,
    selecting = false,
    isSelected,
  }: { byDate: boolean; selecting?: boolean; isSelected: (id: string) => boolean },
): LedgerDays | null {
  const [open, setOpen] = useState(false);
  if (!byDate) return null;
  const today = localCalendarDate();
  const headings = dayHeadings(shown, all, today);
  const onlyUpcoming = [...headings.values()].every((heading) => heading.day === UPCOMING);
  const forced =
    selecting || onlyUpcoming || shown.some((row) => row.date > today && isSelected(row.id));
  return {
    today,
    headings,
    upcomingOpen: forced || open,
    toggleUpcoming: forced ? undefined : () => setOpen((value) => !value),
  };
}
