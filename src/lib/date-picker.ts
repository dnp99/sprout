import { shiftCalendarDate } from "./calendar";

/** Pure calendar math for the shared `DatePicker`. Every value is an ISO
 * `YYYY-MM-DD` calendar day (or `YYYY-MM` month) handled in UTC, matching the
 * ledger's calendar helpers so no time zone or DST shift can move a day. */

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** A real calendar day in strict ISO form; rejects "2026-02-30" etc. */
export function isIsoDay(value: string | undefined | null): value is string {
  if (!value || !ISO_DAY.test(value)) return false;
  return new Date(`${value}T12:00:00Z`).toISOString().slice(0, 10) === value;
}

/** Days in a `YYYY-MM` month. */
function daysInMonth(month: string): number {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0, 12)).getUTCDate();
}

/** Move a month key by whole months ("2026-12" + 1 → "2027-01"). */
export function shiftMonth(month: string, months: number): string {
  const [y, m] = month.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1 + months, 1, 12));
  return date.toISOString().slice(0, 7);
}

/** Same day-of-month in another month, clamped so Jan 31 + 1 → Feb 28/29
 * instead of overflowing into March like `Date#setUTCMonth` would. */
export function shiftDayByMonths(day: string, months: number): string {
  const month = shiftMonth(day.slice(0, 7), months);
  const dom = Math.min(Number(day.slice(8, 10)), daysInMonth(month));
  return `${month}-${String(dom).padStart(2, "0")}`;
}

/** A fixed six-week, Monday-first grid (42 days, adjacent-month days
 * included). Always six rows so the popover never changes height while the
 * user pages through months; Monday-first matches `EverydayCalendar`. */
export function datePickerGrid(month: string): string[] {
  const first = `${month}-01`;
  const offset = (new Date(`${first}T12:00:00Z`).getUTCDay() + 6) % 7;
  const start = shiftCalendarDate(first, -offset);
  return Array.from({ length: 42 }, (_, i) => shiftCalendarDate(start, i));
}

/** ISO days compare lexically, so range checks are plain string compares. */
export function isDayInRange(day: string, min?: string, max?: string): boolean {
  return (!isIsoDay(min) || day >= min) && (!isIsoDay(max) || day <= max);
}

/** Pull a day back inside [min, max] (used for the initial focus target). */
export function clampDay(day: string, min?: string, max?: string): string {
  if (isIsoDay(min) && day < min) return min;
  if (isIsoDay(max) && day > max) return max;
  return day;
}

/** The day the keyboard moves focus to, following the WAI-ARIA date picker
 * dialog pattern: arrows by day/week, Home/End to the week's edges,
 * PageUp/PageDown by month (Shift → year). Returns null for other keys.
 * The result is clamped to [min, max] so focus never lands on a disabled day. */
export function dayForKey(
  day: string,
  key: string,
  shift = false,
  min?: string,
  max?: string,
): string | null {
  const weekday = (new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7;
  const next = (() => {
    switch (key) {
      case "ArrowLeft":
        return shiftCalendarDate(day, -1);
      case "ArrowRight":
        return shiftCalendarDate(day, 1);
      case "ArrowUp":
        return shiftCalendarDate(day, -7);
      case "ArrowDown":
        return shiftCalendarDate(day, 7);
      case "Home":
        return shiftCalendarDate(day, -weekday);
      case "End":
        return shiftCalendarDate(day, 6 - weekday);
      case "PageUp":
        return shiftDayByMonths(day, shift ? -12 : -1);
      case "PageDown":
        return shiftDayByMonths(day, shift ? 12 : 1);
      default:
        return null;
    }
  })();
  return next && clampDay(next, min, max);
}

/** Localized label for an ISO day. Formatted in UTC from noon so the label
 * can never drift to a neighbouring day in the viewer's time zone. */
export function formatPickerDay(
  day: string,
  locale: string,
  options: Intl.DateTimeFormatOptions = { dateStyle: "medium" },
): string {
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" }).format(
    new Date(`${day}T12:00:00Z`),
  );
}
