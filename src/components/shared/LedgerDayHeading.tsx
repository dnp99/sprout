"use client";
import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { Checkbox } from "@/components/ui/Checkbox";
import { useFormatters } from "@/i18n/useFormatters";
import type { LedgerDays } from "@/hooks/useLedgerDays";
import { UPCOMING, type DayHeading } from "@/lib/transactions/day-groups";

/** One record of a transaction list, preceded by its day's heading when it is the
 * day's first. Records under a collapsed Upcoming heading are left out. */
export function LedgerDayItem({
  id,
  date,
  days,
  pending,
  children,
}: {
  id: string;
  date: string;
  days: LedgerDays | null;
  /** Purchases still pending at the bank, first under Upcoming. */
  pending?: ReactNode;
  /** `showDate` is false when the heading already states the record's day. */
  children: (showDate: boolean) => ReactNode;
}) {
  const heading = days?.headings.get(id);
  const upcoming = !!days && date > days.today;
  return (
    <>
      {days && heading && <LedgerDayHeading heading={heading} days={days} />}
      {heading?.day === UPCOMING && days?.upcomingOpen && pending}
      {(!upcoming || days.upcomingOpen) && children(!days || upcoming)}
    </>
  );
}

/** A day with only income states the income, so it never reads as no activity. */
export function LedgerDayHeading({ heading, days }: { heading: DayHeading; days: LedgerDays }) {
  const t = useTranslations("txns");
  const fmt = useFormatters();
  const { day, count, spentCents, incomeCents } = heading;
  const noon = `${day}T12:00:00Z`;
  const sameYear = day.slice(0, 4) === days.today.slice(0, 4);
  const incomeOnly = spentCents === 0 && incomeCents !== 0;
  const amount = (spentCents !== 0 || incomeOnly) && (
    <span className="tabular-nums">
      {incomeOnly ? fmt.money(incomeCents, { signed: true }) : fmt.money(spentCents)}
    </span>
  );
  const className = "record-day-heading text-meta font-semibold text-ink";
  const row = "flex items-baseline justify-between gap-3";
  if (day === UPCOMING && days.toggleUpcoming)
    return (
      <h2 className={className} data-collapsible={days.upcomingOpen ? "open" : "closed"}>
        <button
          type="button"
          aria-expanded={days.upcomingOpen}
          onClick={days.toggleUpcoming}
          className="flex min-h-11 w-full items-center justify-between gap-3 text-left"
        >
          <span className="flex items-center gap-1.5">
            <span className="text-primary-dark">{t("upcomingCount", { count })}</span>
            <ChevronDown
              size={14}
              strokeWidth={2}
              aria-hidden="true"
              className={`text-primary-dark transition-transform ${days.upcomingOpen ? "rotate-180" : ""}`}
            />
          </span>
          {amount}
        </button>
      </h2>
    );
  const label =
    day === UPCOMING
      ? t("upcomingCount", { count })
      : sameYear
        ? fmt.txnDate(noon)
        : fmt.txnSearchDate(noon);
  // Upcoming gathers many dates, so it isn't a day to select.
  const selection = day === UPCOMING ? undefined : days.selection;
  if (selection) {
    const picked = heading.ids.filter(days.isSelected).length;
    return (
      <h2 className={`${className} ${row}`} data-selectable={selection.wide ? "wide" : ""}>
        <Checkbox
          checked={picked === count}
          mixed={picked > 0 && picked < count}
          round={selection.round}
          disabled={selection.disabled}
          onChange={() => selection.onToggle(heading.ids)}
          label={t("selectDay", { date: label, count })}
          className={`gap-3 ${selection.wide ? "min-h-11 min-w-0 flex-1" : "self-stretch"}`}
        >
          <span className="text-primary-dark">{label}</span>
        </Checkbox>
        {amount}
      </h2>
    );
  }
  return (
    <h2 className={`${className} ${row}`}>
      <span className="text-primary-dark">{label}</span>
      {amount}
    </h2>
  );
}
