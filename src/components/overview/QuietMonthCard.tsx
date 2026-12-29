"use client";

import { CalendarOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import { localCalendarDate } from "@/lib/calendar";
import type { QuietMonth } from "@/lib/quiet-month";

/** One message for a month with nothing recorded, instead of several empty cards. */
export function QuietMonthCard({
  quiet,
  month,
  onAdd,
  addDisabled = false,
  onMonthChange,
}: {
  quiet: QuietMonth;
  /** YYYY-MM */
  month: string;
  /** Left out where nothing can be added, such as an archived group. */
  onAdd?: () => void;
  addDisabled?: boolean;
  onMonthChange: (month: string) => void;
}) {
  const t = useTranslations("overview");
  const nav = useTranslations("nav");
  const { locale } = useFormatters();
  // The year only where it isn't this one, so the line reads like speech.
  const name = (key: string) =>
    new Intl.DateTimeFormat(locale, {
      month: "long",
      year: key.slice(0, 4) === localCalendarDate().slice(0, 4) ? undefined : "numeric",
      timeZone: "UTC",
    }).format(new Date(`${key}-01T12:00:00Z`));
  const { when, recordedMonth } = quiet;
  return (
    <section
      data-quiet-month
      aria-labelledby="quiet-month-title"
      className="dashboard-card flex h-full flex-col items-center justify-center gap-1.5 text-center"
    >
      <CalendarOff size={28} strokeWidth={1.75} aria-hidden="true" className="mb-1 text-muted" />
      <h2 id="quiet-month-title" className="text-[16px] font-semibold text-ink">
        {t(`quietTitle.${when}`, { month: name(month) })}
      </h2>
      <p className="max-w-[340px] text-balance text-body text-muted">{t(`quietDetail.${when}`)}</p>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        {onAdd && (
          <button
            type="button"
            onClick={onAdd}
            disabled={addDisabled}
            className="dashboard-link dashboard-primary bg-primary text-onprimary"
          >
            {nav("addTransaction")}
          </button>
        )}
        {recordedMonth && (
          <button
            type="button"
            onClick={() => onMonthChange(recordedMonth)}
            className="dashboard-link"
          >
            {t("quietGoTo", { month: name(recordedMonth) })}
          </button>
        )}
      </div>
    </section>
  );
}
