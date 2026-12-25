"use client";
import { useMemo } from "react";
import { CheckCircle2, CircleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import { StatTile } from "./import-map/StatTile";
import { formatImportDay, importedTotals } from "@/lib/import/display";
import type { ImportSummary } from "@/lib/import/types";

/** The import's Done step, shared by desktop and mobile (and group imports).
 *  A short success header with a sanity line (date range · net total · file),
 *  result tiles, and — when anything landed uncategorized — a card that opens
 *  Transactions filtered to exactly those rows. `rows` are what was submitted
 *  (reviewed rows, or mapped rows for groups); totals are computed from them so
 *  the import API needs no change. */
export function ImportComplete({
  result,
  rows,
  fileName,
  group = false,
  compact = false,
  onViewTransactions,
  onViewUncategorized,
  onImportAnother,
}: {
  result: Pick<
    ImportSummary,
    "imported" | "excluded" | "aiCategorized" | "reconciled" | "uncategorized"
  >;
  rows: readonly { amountCents: number; occurredAt: string; kind?: string }[];
  fileName: string;
  group?: boolean;
  compact?: boolean;
  onViewTransactions: () => void;
  /** Omitted where no filtered view exists (groups): the card then just informs. */
  onViewUncategorized?: () => void;
  onImportAnother: () => void;
}) {
  const t = useTranslations("importer");
  const fmt = useFormatters();
  const { totalCents, from, to } = useMemo(() => importedTotals(rows), [rows]);

  const range =
    from && to
      ? from.getTime() === to.getTime()
        ? formatImportDay(from, fmt.locale)
        : `${formatImportDay(from, fmt.locale)} – ${formatImportDay(to, fmt.locale)}`
      : null;
  const sanity = [
    range,
    fmt.money(totalCents, { signed: true }),
    fileName ? t("doneFrom", { file: fileName }) : null,
  ].filter(Boolean);

  // Added always shows; the rest only when they happened, so a simple file
  // gets a simple screen. Groups report invalid rows as "skipped", not moves.
  const tiles = [
    { key: "added", label: t("tileAdded"), value: result.imported, tone: "good" as const },
    { key: "ai", label: t("tileAi"), value: result.aiCategorized },
    { key: "captured", label: t("tileCaptured"), value: result.reconciled },
    {
      key: "excluded",
      label: group ? t("tileSkipped") : t("tileExcluded"),
      value: result.excluded,
    },
  ].filter((tile) => tile.key === "added" || tile.value > 0);

  return (
    <div className="mt-4 rounded-[18px] border border-edge bg-card p-5 sm:p-6">
      <div className={compact ? "text-center" : "flex items-center gap-4"}>
        <span
          className={`feature-icon flex h-12 w-12 flex-none items-center justify-center rounded-full bg-primary-soft text-primary ${
            compact ? "mx-auto" : ""
          }`}
        >
          <CheckCircle2 size={24} strokeWidth={2.2} />
        </span>
        <div className={compact ? "mt-3" : "min-w-0"}>
          <h2 className="text-[20px] font-bold tracking-[-.02em] text-ink">
            {t("doneTitle", { count: result.imported })}
          </h2>
          <p className="mt-0.5 truncate text-[13px] font-medium tabular-nums text-muted">
            {sanity.join(" · ")}
          </p>
        </div>
      </div>

      <div className={`mt-5 grid gap-2 ${compact ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-4"}`}>
        {tiles.map((tile) => (
          <StatTile key={tile.key} label={tile.label} value={tile.value} tone={tile.tone} />
        ))}
      </div>

      {result.uncategorized > 0 ? (
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-[12px] bg-primary-soft px-4 py-3">
          <CircleAlert size={18} strokeWidth={2} className="flex-none text-primary" aria-hidden />
          <div className="min-w-0 flex-1">
            <div className="text-[13.5px] font-semibold text-primary-dark">
              {t("attentionTitle", { count: result.uncategorized })}
            </div>
            <div className="text-[12.5px] font-medium text-primary-dark">{t("attentionBody")}</div>
          </div>
          {onViewUncategorized && (
            <button
              type="button"
              onClick={onViewUncategorized}
              className={`action-button min-h-11 rounded-[10px] bg-card px-4 text-[13.5px] font-semibold text-primary transition hover:bg-bg ${
                compact ? "w-full" : ""
              }`}
            >
              {t("attentionAction")}
            </button>
          )}
        </div>
      ) : (
        <div className="mt-3 flex items-center gap-2 rounded-[12px] bg-bg px-4 py-3 text-[13px] font-semibold text-ink">
          <CheckCircle2 size={16} strokeWidth={2.2} className="text-green" aria-hidden />
          {t("allCategorized")}
        </div>
      )}

      <div className={`mt-5 flex gap-2 ${compact ? "flex-col" : "justify-end"}`}>
        <button
          type="button"
          onClick={onImportAnother}
          className={`action-button min-h-11 rounded-[12px] border border-edge bg-card px-5 text-[14px] font-semibold text-muted transition hover:bg-track hover:text-ink ${
            compact ? "order-2" : ""
          }`}
        >
          {t("importAnotherFile")}
        </button>
        <button
          type="button"
          onClick={onViewTransactions}
          className="action-button min-h-11 rounded-[12px] bg-primary px-5 text-[14px] font-semibold text-onprimary"
        >
          {t("viewTransactions")}
        </button>
      </div>
    </div>
  );
}
