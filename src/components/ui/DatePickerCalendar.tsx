"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { localCalendarDate } from "@/lib/calendar";
import {
  clampDay,
  datePickerGrid,
  dayForKey,
  formatPickerDay,
  isDayInRange,
  isIsoDay,
  shiftDayByMonths,
} from "@/lib/date-picker";

/** The themed month grid inside `DatePicker` (popover on desktop, bottom
 * sheet on phones). Follows the WAI-ARIA date picker dialog pattern: a roving
 * tabindex over `role="grid"` cells, arrow/Home/End/PageUp/PageDown movement,
 * Enter/Space to choose and Escape to dismiss. All presentation comes from
 * `date-picker.css`, which only reads palette variables, so every visual
 * theme and light/dark mode apply without per-theme forks here. */
export function DatePickerCalendar({
  value,
  min,
  max,
  locale,
  labelId,
  onSelect,
  onClear,
  onDismiss,
}: {
  value: string;
  min?: string;
  max?: string;
  locale: string;
  labelId: string;
  onSelect: (day: string) => void;
  onClear?: () => void;
  onDismiss: () => void;
}) {
  const t = useTranslations("datePicker");
  const today = localCalendarDate();
  const [focusDay, setFocusDay] = useState(() =>
    clampDay(isIsoDay(value) ? value : today, min, max),
  );
  const grid = useRef<HTMLDivElement>(null);
  const viewMonth = focusDay.slice(0, 7);
  const days = datePickerGrid(viewMonth);
  const weeks = Array.from({ length: 6 }, (_, w) => days.slice(w * 7, w * 7 + 7));

  // Keep DOM focus on the roving cell whenever the target day changes
  // (including on open), so screen readers announce the new date.
  useEffect(() => {
    grid.current?.querySelector<HTMLButtonElement>(`[data-day="${focusDay}"]`)?.focus();
  }, [focusDay]);

  function page(months: number) {
    setFocusDay((day) => clampDay(shiftDayByMonths(day, months), min, max));
  }
  const prevDisabled =
    isIsoDay(min) && shiftDayByMonths(focusDay, -1).slice(0, 7) < min.slice(0, 7);
  const nextDisabled = isIsoDay(max) && shiftDayByMonths(focusDay, 1).slice(0, 7) > max.slice(0, 7);
  const todayAllowed = isDayInRange(today, min, max);

  return (
    <div className="date-picker-calendar">
      <div className="date-picker-header">
        <h2 id={labelId} className="date-picker-title" aria-live="polite">
          {formatPickerDay(`${viewMonth}-01`, locale, { month: "long", year: "numeric" })}
        </h2>
        <button
          type="button"
          className="date-picker-nav"
          aria-label={t("previousMonth")}
          disabled={prevDisabled}
          onClick={() => page(-1)}
        >
          <ChevronLeft size={16} strokeWidth={2} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="date-picker-nav"
          aria-label={t("nextMonth")}
          disabled={nextDisabled}
          onClick={() => page(1)}
        >
          <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
      <div
        ref={grid}
        role="grid"
        aria-labelledby={labelId}
        className="date-picker-grid"
        onKeyDown={(event) => {
          const next = dayForKey(focusDay, event.key, event.shiftKey, min, max);
          if (next) {
            event.preventDefault();
            setFocusDay(next);
          } else if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            if (isDayInRange(focusDay, min, max)) onSelect(focusDay);
          }
        }}
      >
        <div role="row" className="date-picker-row">
          {weeks[0].map((day) => (
            <span
              role="columnheader"
              key={day}
              className="date-picker-weekday"
              aria-label={formatPickerDay(day, locale, { weekday: "long" })}
            >
              {formatPickerDay(day, locale, { weekday: "narrow" })}
            </span>
          ))}
        </div>
        {weeks.map((week) => (
          <div role="row" key={week[0]} className="date-picker-row">
            {week.map((day) => {
              const inRange = isDayInRange(day, min, max);
              return (
                <span role="gridcell" key={day} aria-selected={day === value}>
                  <button
                    type="button"
                    data-day={day}
                    tabIndex={day === focusDay ? 0 : -1}
                    disabled={!inRange}
                    aria-label={formatPickerDay(day, locale, { dateStyle: "full" })}
                    aria-current={day === today ? "date" : undefined}
                    data-selected={day === value || undefined}
                    data-outside={!day.startsWith(viewMonth) || undefined}
                    className="date-picker-day"
                    onClick={() => onSelect(day)}
                  >
                    {Number(day.slice(8, 10))}
                  </button>
                </span>
              );
            })}
          </div>
        ))}
      </div>
      <div className="date-picker-footer">
        {onClear ? (
          <button type="button" className="date-picker-action" onClick={onClear}>
            {t("clear")}
          </button>
        ) : (
          <button type="button" className="date-picker-action" onClick={onDismiss}>
            {t("cancel")}
          </button>
        )}
        <button
          type="button"
          className="date-picker-action"
          data-primary
          disabled={!todayAllowed}
          onClick={() => onSelect(today)}
        >
          {t("today")}
        </button>
      </div>
    </div>
  );
}
