"use client";
import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { reviewSummary } from "@/lib/import/display";
import type { ReviewRow } from "@/lib/import/types";

/** The review step's pinned footer: what will be written (rows · net total ·
 *  how many still need a category) beside Back and Import, so finishing never
 *  means scrolling past every row. Sticky inside the page's scroll area; the
 *  phone scroll area's bottom padding already clears the tab bar. */
export function ReviewImportBar({
  rows,
  money,
  busy,
  onBack,
  onImport,
  compact = false,
}: {
  rows: ReviewRow[];
  money: (cents: number) => string;
  busy: boolean;
  onBack: () => void;
  onImport: () => void;
  compact?: boolean;
}) {
  const t = useTranslations("importer");
  const { totalCents, counts } = useMemo(() => reviewSummary(rows), [rows]);
  const summary = (
    <div className="min-w-0 text-[12.5px] font-medium text-muted">
      <span className="font-semibold text-ink">{t("reviewCount", { count: rows.length })}</span>
      <span aria-hidden="true"> · </span>
      <span className="tabular-nums">{money(totalCents)}</span>
      {counts.needs > 0 && (
        <>
          <span aria-hidden="true"> · </span>
          <span className="font-semibold text-primary">
            {t("reviewNeedsCount", { count: counts.needs })}
          </span>
        </>
      )}
    </div>
  );
  const importButton = (
    <button
      type="button"
      onClick={onImport}
      disabled={busy || rows.length === 0}
      className={`action-button min-h-11 rounded-[12px] bg-primary px-5 text-[14px] font-semibold text-onprimary disabled:opacity-50 ${
        compact ? "flex-1" : ""
      }`}
    >
      {busy ? t("importing") : t("importN", { count: rows.length })}
    </button>
  );
  const backButton = (
    <button
      type="button"
      onClick={onBack}
      disabled={busy}
      className="action-button min-h-11 rounded-[12px] border border-edge bg-card px-4 text-[14px] font-semibold text-muted transition hover:bg-track hover:text-ink disabled:opacity-50"
    >
      {t("back")}
    </button>
  );
  return (
    <div className="sticky bottom-3 z-10 mt-4 rounded-[14px] border border-edge bg-card px-4 py-3 shadow-lg">
      {compact ? (
        <>
          {summary}
          <div className="mt-2.5 flex gap-2">
            {backButton}
            {importButton}
          </div>
        </>
      ) : (
        <div className="flex items-center justify-between gap-3">
          {summary}
          <div className="flex flex-none gap-2">
            {backButton}
            {importButton}
          </div>
        </div>
      )}
    </div>
  );
}
