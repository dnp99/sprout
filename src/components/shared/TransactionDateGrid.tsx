"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import { calendarDays, localCalendarDate, shiftCalendarDate } from "@/lib/calendar";
import { formatShortMonthYear } from "@/lib/format";
import { shiftMonthKey } from "@/lib/trends";
import { MonthSelector } from "./MonthSelector";

const daySteps: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -7,
  ArrowDown: 7,
};

/** The Filters form owns Apply and Cancel. The grid only edits its date draft. */
export function TransactionDateGrid({
  mode,
  month,
  from,
  to,
  onChange,
}: {
  mode: "day" | "range";
  month: string;
  from: string;
  to: string;
  onChange: (from: string, to: string) => void;
}) {
  const t = useTranslations("txns");
  const overview = useTranslations("overview");
  const fmt = useFormatters();
  const [visibleMonth, setVisibleMonth] = useState(() => (from || to).slice(0, 7) || month);
  const [start, setStart] = useState("");
  const [focused, setFocused] = useState(from);
  const grid = useRef<HTMLDivElement>(null);
  const moveFocus = useRef(false);
  const days = calendarDays(visibleMonth);
  const today = localCalendarDate();
  const tabStop = [focused, today, `${visibleMonth}-01`].find((value) =>
    value.startsWith(visibleMonth),
  );
  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    grid.current?.querySelector<HTMLButtonElement>(`[data-date="${focused}"]`)?.focus();
  }, [focused]);
  const weekday = new Intl.DateTimeFormat(fmt.locale, { weekday: "short", timeZone: "UTC" });
  const date = (day: string) => new Date(`${day}T12:00:00Z`);
  const fullDate = new Intl.DateTimeFormat(fmt.locale, { dateStyle: "full", timeZone: "UTC" });
  const previewDate = new Intl.DateTimeFormat(fmt.locale, { dateStyle: "medium", timeZone: "UTC" });

  function choose(day: string) {
    setVisibleMonth(day.slice(0, 7));
    if (mode === "day") onChange(day, day);
    else if (!start) {
      setStart(day);
      onChange(day, day);
    } else {
      const [first, last] = [start, day].sort();
      onChange(first, last);
      setStart("");
    }
  }
  return (
    <div className="space-y-2">
      <MonthSelector
        compact
        label={fmt.monthKey(visibleMonth)}
        shortLabel={formatShortMonthYear(date(`${visibleMonth}-01`), fmt.locale)}
        ariaLabel={overview("chooseMonth")}
        onPrevious={() => setVisibleMonth(shiftMonthKey(visibleMonth, -1))}
        onNext={() => setVisibleMonth(shiftMonthKey(visibleMonth, 1))}
      />
      <div
        ref={grid}
        className="grid grid-cols-7 text-center max-[359px]:-mx-3"
        role="group"
        aria-label={t(mode === "range" ? "dateRange" : "colDate")}
      >
        {days.slice(0, 7).map((day) => (
          <span key={day} aria-hidden="true" className="py-1 text-meta text-muted">
            {weekday.format(date(day))}
          </span>
        ))}
        {days.map((day) => {
          const endpoint = day === from || day === to;
          const between = mode === "range" && !!from && !!to && day > from && day < to;
          return (
            <button
              key={day}
              type="button"
              aria-label={fullDate.format(date(day))}
              aria-current={day === today ? "date" : undefined}
              aria-pressed={endpoint || between}
              data-date={day}
              data-range-interior={between || undefined}
              tabIndex={day === tabStop ? 0 : -1}
              className={`transaction-date-cell min-h-11 text-control tabular-nums focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${endpoint ? "rounded-[8px] bg-primary font-semibold text-onprimary" : between ? "bg-primary-soft text-ink" : day.startsWith(visibleMonth) ? "rounded-[8px] text-ink hover:bg-track" : "rounded-[8px] text-muted hover:bg-track"}`}
              onFocus={() => setFocused(day)}
              onKeyDown={(event) => {
                const step = daySteps[event.key];
                if (!step) return;
                event.preventDefault();
                const next = shiftCalendarDate(day, step);
                moveFocus.current = true;
                setFocused(next);
                setVisibleMonth(next.slice(0, 7));
              }}
              onClick={() => choose(day)}
            >
              {Number(day.slice(-2))}
            </button>
          );
        })}
      </div>
      <div className="space-y-1 text-meta text-muted" aria-live="polite">
        {mode === "range" && <p>{t(start ? "pickEndDate" : "pickStartDate")}</p>}
        {(from || to) && (
          <p className="font-medium text-ink">
            {from ? previewDate.format(date(from)) : ""}
            {to && to !== from ? ` – ${previewDate.format(date(to))}` : ""}
          </p>
        )}
      </div>
    </div>
  );
}
