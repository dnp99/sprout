"use client";

import { X } from "lucide-react";
import { useEffect, useMemo } from "react";
import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import { formatWeekdayDate } from "@/lib/format";
import {
  displayMerchant,
  groupRowsByDay,
  formatImportDay,
  importDateRange,
  importDay,
  skippedRowIndexes,
} from "@/lib/import/display";
import type { MappedRow } from "@/lib/import/types";

/** Read-only, pre-import check of every mapped CSV row before any write.
 *  Reads like a statement: a summary strip, rows grouped under day headings,
 *  tidied merchant names (bank text underneath), aligned amounts, and rows that
 *  won't import faded with their reason. Type and category are left to the
 *  Review step, which is where they can actually change. */
export function ImportAllRowsDialog({
  rows,
  onClose,
  invalidRows = [],
  totalCents,
  onContinue,
}: {
  rows: MappedRow[];
  onClose: () => void;
  /** Preflight errors (CSV line numbers); those rows render as skipped. */
  invalidRows?: readonly { row: number; reason: string }[];
  /** Signed total of rows that will import, from preflight. */
  totalCents?: number;
  /** When given, the footer offers the next step straight from the dialog. */
  onContinue?: { label: string; disabled?: boolean; run: () => void };
}) {
  const t = useTranslations("importer");
  const fmt = useFormatters();
  const groups = useMemo(() => groupRowsByDay(rows), [rows]);
  const skipped = useMemo(() => skippedRowIndexes(invalidRows), [invalidRows]);
  const range = useMemo(() => importDateRange(rows), [rows]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const summary = [
    t("allRowsCount", { count: rows.length }),
    range
      ? range.from.getTime() === range.to.getTime()
        ? formatImportDay(range.from, fmt.locale)
        : `${formatImportDay(range.from, fmt.locale)} – ${formatImportDay(range.to, fmt.locale)}`
      : null,
    totalCents !== undefined
      ? t("allRowsTotal", { amount: fmt.money(totalCents, { signed: true, forceCents: true }) })
      : null,
  ].filter((item): item is string => Boolean(item));

  return (
    <div
      className="modal-backdrop fixed inset-0 z-[90] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="import-all-rows-title"
        className="flex max-h-[min(760px,calc(100dvh-2rem))] w-full max-w-[760px] flex-col overflow-hidden rounded-[18px] border border-edge bg-card shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-4 px-5 pb-3 pt-4">
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-[.08em] text-muted">
              {t("previewLabel")}
            </div>
            <h2
              id="import-all-rows-title"
              className="mt-1 text-[19px] font-bold tracking-[-.02em] text-ink"
            >
              {t("previewAllTitle")}
            </h2>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {summary.map((item) => (
                <span
                  key={item}
                  className="rounded-full bg-track px-2.5 py-1 text-[12px] font-semibold tabular-nums text-ink"
                >
                  {item}
                </span>
              ))}
              {skipped.size > 0 && (
                <span className="rounded-full bg-track px-2.5 py-1 text-[12px] font-semibold text-danger">
                  {t("willSkip", { count: skipped.size })}
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("closePreview")}
            className="flex h-11 w-11 flex-none items-center justify-center rounded-[10px] text-muted transition hover:bg-track hover:text-ink"
          >
            <X size={19} />
          </button>
        </header>

        <div className="min-h-0 overflow-auto px-5 pb-2">
          {groups.map((group) => {
            const day = importDay(group.day);
            return (
              <section key={group.day || "undated"} className="pt-3">
                <h3 className="sticky top-0 z-[1] bg-card py-1.5 text-[11.5px] font-bold uppercase tracking-[.06em] text-muted">
                  {day ? formatWeekdayDate(day, fmt.locale) : t("noDate")}
                </h3>
                <ul className="divide-y divide-track">
                  {group.rows.map(({ row, index }) => {
                    const reason = skipped.get(index);
                    const pretty = displayMerchant(row.merchant);
                    return (
                      <li
                        key={index}
                        className={`flex items-start justify-between gap-4 py-2.5 ${reason ? "opacity-55" : ""}`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-[13.5px] font-semibold leading-snug text-ink">
                            {pretty || "—"}
                          </div>
                          {pretty !== row.merchant && (
                            <div className="mt-0.5 truncate text-[11.5px] font-medium text-muted">
                              {row.merchant}
                            </div>
                          )}
                          {reason && (
                            <div className="mt-0.5 text-[11.5px] font-semibold text-danger">
                              {t("skippedReason", { reason })}
                            </div>
                          )}
                        </div>
                        <span
                          className={`flex-none text-[13.5px] font-semibold tabular-nums ${row.amountCents >= 0 ? "text-green" : "text-ink"}`}
                        >
                          {fmt.money(row.amountCents, { signed: true, forceCents: true })}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>

        <footer className="flex flex-wrap justify-end gap-2.5 border-t border-track px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="action-button min-h-11 rounded-[10px] bg-track px-4 text-[13px] font-semibold text-ink transition hover:bg-primary-soft"
          >
            {t("close")}
          </button>
          {onContinue && (
            <button
              type="button"
              disabled={onContinue.disabled}
              onClick={() => {
                onClose();
                onContinue.run();
              }}
              className="action-button min-h-11 rounded-[10px] bg-primary px-4 text-[13px] font-semibold text-onprimary disabled:opacity-50"
            >
              {onContinue.label}
            </button>
          )}
        </footer>
      </section>
    </div>
  );
}
