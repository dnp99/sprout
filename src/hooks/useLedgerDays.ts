"use client";
import { useState } from "react";
import { localCalendarDate } from "@/lib/calendar";
import { dayHeadings, UPCOMING, type DayHeading, type DayRow } from "@/lib/transactions/day-groups";

/** Lets a day heading select its records; omit it where rows show no checkbox. */
export interface DaySelection {
  onToggle: (ids: string[]) => void;
  disabled?: boolean;
  /** Phones: the whole heading is the target. */
  wide?: boolean;
  /** Matches the round marks on Personal's phone rows. */
  round?: boolean;
}

export interface LedgerDays {
  today: string;
  headings: Map<string, DayHeading>;
  upcomingOpen: boolean;
  /** Absent while Upcoming has to stay open. */
  toggleUpcoming?: () => void;
  isSelected: (id: string) => boolean;
  selection?: DaySelection;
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
    selection,
  }: {
    byDate: boolean;
    selecting?: boolean;
    isSelected: (id: string) => boolean;
    selection?: DaySelection;
  },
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
    isSelected,
    selection,
  };
}
