"use client";

import { ArrowUpDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import { displayMerchant, importDay } from "@/lib/import/display";
import { formatShortDate } from "@/lib/format";
import type { MappedRow } from "@/lib/import/types";

/** Compact sample of the mapped file beside (desktop) or below (mobile) the
 *  Map card. Merchant names are tidied for reading only; the bank's original
 *  text is kept in the tooltip so it can still be matched to a statement. */
export function MappingPreview({
  rows,
  totalRows,
  flipSigns,
  onFlipSigns,
  onViewAll,
}: {
  rows: MappedRow[];
  totalRows: number;
  flipSigns: boolean;
  onFlipSigns: () => void;
  onViewAll: () => void;
}) {
  const t = useTranslations("importer");
  const fmt = useFormatters();
  return (
    <div className="rounded-[18px] border border-edge bg-card p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-bold uppercase tracking-[.08em] text-muted">
            {t("previewLabel")}
          </div>
          <div className="mt-1 text-[17px] font-bold tracking-[-.02em] text-ink">
            {t("previewTitle")}
          </div>
        </div>
        <span className="flex-none text-[12px] font-medium text-muted">
          {t("previewShown", { count: rows.length })}
        </span>
      </div>

      <button
        type="button"
        onClick={onFlipSigns}
        aria-pressed={flipSigns}
        className={`mt-3 inline-flex min-h-9 items-center gap-1.5 rounded-[9px] px-2.5 text-[12px] font-semibold transition ${
          flipSigns ? "bg-primary-soft text-primary-dark" : "bg-track text-muted hover:text-ink"
        }`}
      >
        <ArrowUpDown size={13} strokeWidth={2.2} aria-hidden="true" />
        {flipSigns ? t("flipSignsOn") : t("flipSigns")}
      </button>
      {flipSigns && (
        <div className="mt-2 text-[11.5px] font-medium text-muted">{t("flipSignsHint")}</div>
      )}

      <ul className="mt-3 divide-y divide-track">
        {rows.map((r, i) => {
          const day = importDay(r.occurredAt);
          return (
            <li key={i} className="flex items-start justify-between gap-3 py-3">
              <div className="min-w-0 flex-1">
                <div
                  title={r.merchant}
                  className="line-clamp-2 text-[13.5px] font-semibold leading-snug text-ink"
                >
                  {displayMerchant(r.merchant) || "—"}
                </div>
                <div className="mt-0.5 text-[12px] font-medium text-muted">
                  {day ? formatShortDate(day, fmt.locale) : r.occurredAt}
                  {r.sourceCategory ? ` · ${r.sourceCategory}` : ""}
                </div>
              </div>
              <span
                className={`flex-none pt-px text-[13.5px] font-semibold tabular-nums ${r.amountCents >= 0 ? "text-green" : "text-ink"}`}
              >
                {fmt.money(r.amountCents, { signed: true, forceCents: true })}
              </span>
            </li>
          );
        })}
      </ul>

      <button
        type="button"
        onClick={onViewAll}
        className="mt-3 min-h-11 w-full rounded-[10px] bg-track px-3 text-[12.5px] font-semibold text-ink transition hover:bg-primary-soft"
      >
        {t("previewAllCta", { count: totalRows })}
      </button>
    </div>
  );
}
