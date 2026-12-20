"use client";
import { ArrowLeft } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import { calendarTotals, shiftCalendarDate, type CalendarRecord } from "@/lib/calendar";
import { recordName } from "@/lib/record-name";
import { compareRecordOrder } from "@/lib/record-order";
import { EntitySymbol } from "@/components/ui/EntitySymbol";
import { SkeletonRows } from "@/components/ui/Skeleton";

/** Home's record list in both ledgers. Days are headings, so a row never repeats its
 * date. Choosing a day in the calendar narrows the list to it. */
export function RecentRecordsCard({
  records,
  limit,
  day,
  today,
  loading,
  disabled,
  onEdit,
  onViewAll,
  onShowRecent,
}: {
  records: CalendarRecord[];
  limit: number;
  /** The chosen calendar day, or null for the latest records. */
  day: string | null;
  today: string;
  loading: boolean;
  disabled: boolean;
  onEdit?: (id: string) => void;
  onViewAll: () => void;
  onShowRecent: () => void;
}) {
  const t = useTranslations("everydayCalendar");
  const fmt = useFormatters();
  const dayName = (date: string) => {
    if (date === today) return t("today");
    if (date === shiftCalendarDate(today, -1))
      return recordName(
        new Intl.RelativeTimeFormat(fmt.locale, { numeric: "auto" }).format(-1, "day"),
        fmt.locale,
      );
    return recordName(
      new Intl.DateTimeFormat(fmt.locale, {
        weekday: "long",
        month: "short",
        day: "numeric",
        year: date.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric",
        timeZone: "UTC",
      }).format(new Date(`${date}T12:00:00Z`)),
      fmt.locale,
    );
  };
  const rows = [...records].sort(compareRecordOrder).slice(0, limit);
  const days = [...new Set(rows.map((row) => row.date))];
  const totals = calendarTotals(records);
  return (
    <section
      aria-label={t("recentTransactions")}
      aria-busy={loading}
      className="calendar-agenda dashboard-card dashboard-recent min-w-0"
    >
      <div className="dashboard-heading">
        <h2 className="text-body font-semibold text-ink">
          {day ? dayName(day) : t("recentTransactions")}
        </h2>
        <button
          type="button"
          onClick={onViewAll}
          disabled={loading}
          aria-label={t("viewAll")}
          className="dashboard-text-link"
        >
          {t("viewAllShort")}
        </button>
      </div>
      {day && (
        <div className="flex flex-wrap items-center justify-between gap-x-3 text-meta text-muted">
          <p>
            {t("daily", {
              spending: fmt.money(totals.spendingCents),
              income: fmt.money(totals.incomeCents),
            })}
          </p>
          <button type="button" onClick={onShowRecent} className="dashboard-text-link">
            <ArrowLeft size={14} strokeWidth={2} aria-hidden="true" />
            {t("recentTransactions")}
          </button>
        </div>
      )}
      {loading ? (
        <SkeletonRows rows={5} className="mt-3" />
      ) : !rows.length ? (
        <p className="py-3 text-body text-muted">{t("empty")}</p>
      ) : (
        days.map((date) => (
          <div key={date} className="dashboard-day">
            {!day && <h3 className="text-meta font-medium text-muted">{dayName(date)}</h3>}
            {rows
              .filter((row) => row.date === date)
              .map((row) => {
                const detail = [row.category, row.payerLabel, row.note?.trim()]
                  .filter(Boolean)
                  .join(" · ");
                return (
                  <button
                    key={row.id}
                    type="button"
                    disabled={disabled || !onEdit}
                    onClick={() => onEdit?.(row.id)}
                    title={`${row.name}\n${detail}`}
                    className="dashboard-day-row"
                  >
                    <EntitySymbol emoji={row.emoji} size={16} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-body font-medium text-ink">
                        {row.name}
                      </span>
                      <span className="block truncate text-meta text-muted">{detail}</span>
                    </span>
                    <span
                      className={`dashboard-record-amount text-body font-semibold tabular-nums ${row.amountCents > 0 ? "text-green" : "text-ink"}`}
                    >
                      {fmt.money(row.amountCents, { signed: true })}
                    </span>
                  </button>
                );
              })}
          </div>
        ))
      )}
    </section>
  );
}
