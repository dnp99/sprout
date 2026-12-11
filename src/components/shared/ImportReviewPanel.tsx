"use client";
import { useState } from "react";
import { Sparkles, Trash2, Copy } from "lucide-react";
import { useTranslations } from "next-intl";
import { TransactionCategoryPicker } from "./TransactionCategoryPicker";
import type { TransactionCategoryOption } from "./TransactionEntryForm";
import { formatBudgetInput, parseMoneyInput } from "@/lib/format";
import type { AppLocale } from "@/lib/locale";
import type { ReviewRow } from "@/lib/import/types";

/** Step 3 of the import stepper (plan 034): the full, editable review list.
 *  Every mapped row can have its merchant, amount, date, and category changed,
 *  or be removed, before anything is written. A table on desktop and a stacked
 *  card list on mobile share the same field controls. Presentational — the
 *  rows, edit/remove actions, and AI status come from the import hook. */
export interface ImportReviewPanelProps {
  rows: ReviewRow[];
  categories: TransactionCategoryOption[];
  onEdit: (clientId: string, patch: Partial<ReviewRow>) => void;
  onRemove: (clientId: string) => void;
  aiStatus: "idle" | "loading" | "ready" | "error";
  variant: "table" | "cards";
  locale: AppLocale;
  money: (cents: number) => string;
}

export function ImportReviewPanel({
  rows,
  categories,
  onEdit,
  onRemove,
  aiStatus,
  variant,
  locale,
  money,
}: ImportReviewPanelProps) {
  const t = useTranslations("importer");
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-[13px] font-semibold text-ink">
          {t("reviewCount", { count: rows.length })}
        </div>
        {aiStatus === "loading" ? (
          <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-primary-dark">
            <Sparkles size={13} strokeWidth={2.2} className="animate-pulse" aria-hidden="true" />
            {t("aiRunning")}
          </span>
        ) : aiStatus === "ready" ? (
          <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted">
            <Sparkles size={13} strokeWidth={2.2} className="text-primary" aria-hidden="true" />
            {t("aiReady")}
          </span>
        ) : null}
      </div>

      {rows.length === 0 ? (
        <div className="mt-4 rounded-[14px] border border-edge bg-track/30 p-6 text-center text-[13px] font-medium text-muted">
          {t("reviewEmpty")}
        </div>
      ) : variant === "table" ? (
        <div className="mt-3 overflow-hidden rounded-[16px] border border-edge bg-card">
          <div className="grid grid-cols-[minmax(0,1.6fr)_128px_148px_minmax(0,1.5fr)_40px] items-center gap-3 border-b border-edge bg-track/40 px-4 py-2.5 text-[11px] font-bold uppercase tracking-[.06em] text-muted">
            <span>{t("reviewMerchant")}</span>
            <span className="text-right">{t("reviewAmount")}</span>
            <span>{t("reviewDate")}</span>
            <span>{t("reviewCategory")}</span>
            <span className="sr-only">{t("remove")}</span>
          </div>
          {rows.map((row) => (
            <TableRow
              key={row.clientId}
              row={row}
              categories={categories}
              onEdit={onEdit}
              onRemove={onRemove}
              locale={locale}
              money={money}
            />
          ))}
        </div>
      ) : (
        <div className="mt-3 space-y-2.5">
          {rows.map((row) => (
            <CardRow
              key={row.clientId}
              row={row}
              categories={categories}
              onEdit={onEdit}
              onRemove={onRemove}
              locale={locale}
              money={money}
            />
          ))}
        </div>
      )}
    </div>
  );
}

interface RowProps {
  row: ReviewRow;
  categories: TransactionCategoryOption[];
  onEdit: (clientId: string, patch: Partial<ReviewRow>) => void;
  onRemove: (clientId: string) => void;
  locale: AppLocale;
  money: (cents: number) => string;
}

/** Desktop: one grid row aligned to the header's columns. */
function TableRow({ row, categories, onEdit, onRemove, locale, money }: RowProps) {
  const t = useTranslations("importer");
  return (
    <div className="grid grid-cols-[minmax(0,1.6fr)_128px_148px_minmax(0,1.5fr)_40px] items-center gap-3 border-b border-edge px-4 py-2.5 transition last:border-0 hover:bg-track/20">
      <div className="min-w-0">
        <input
          type="text"
          value={row.merchant}
          aria-label={t("reviewMerchant")}
          onChange={(e) => onEdit(row.clientId, { merchant: e.target.value })}
          className={`${fieldClass} w-full font-semibold`}
        />
        <RowBadges row={row} />
      </div>
      <AmountInput row={row} onEdit={onEdit} locale={locale} money={money} align="right" />
      <DateInput row={row} onEdit={onEdit} />
      <CategoryField row={row} categories={categories} onEdit={onEdit} />
      <RemoveButton onClick={() => onRemove(row.clientId)} />
    </div>
  );
}

/** Mobile: a transaction-like card — merchant + amount on top, then date and
 *  category labelled beneath. */
function CardRow({ row, categories, onEdit, onRemove, locale, money }: RowProps) {
  const t = useTranslations("importer");
  return (
    <div className="rounded-[16px] border border-edge bg-card p-3.5">
      <div className="grid grid-cols-[minmax(0,1fr)_116px_auto] items-end gap-2.5">
        <LabelledField label={t("reviewMerchant")}>
          <input
            type="text"
            value={row.merchant}
            aria-label={t("reviewMerchant")}
            onChange={(e) => onEdit(row.clientId, { merchant: e.target.value })}
            className={`${fieldClass} w-full font-semibold`}
          />
        </LabelledField>
        <LabelledField label={t("reviewAmount")}>
          <AmountInput row={row} onEdit={onEdit} locale={locale} money={money} align="right" />
        </LabelledField>
        <RemoveButton onClick={() => onRemove(row.clientId)} />
      </div>
      <div className="mt-2.5 grid grid-cols-2 gap-2.5">
        <LabelledField label={t("reviewDate")}>
          <DateInput row={row} onEdit={onEdit} />
        </LabelledField>
        <LabelledField label={t("reviewCategory")}>
          <CategoryField row={row} categories={categories} onEdit={onEdit} />
        </LabelledField>
      </div>
      <RowBadges row={row} />
    </div>
  );
}

// No width here on purpose — each field sets its own (w-full, flex-1, or a
// fixed amount width) so none collapses another in a flex row.
const fieldClass =
  "rounded-[10px] border border-edge bg-card px-3 py-2 text-[13px] font-medium text-ink outline-none transition focus:border-primary";

function LabelledField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[10.5px] font-bold uppercase tracking-[.06em] text-subtle">
        {label}
      </span>
      {children}
    </label>
  );
}

function RemoveButton({ onClick }: { onClick: () => void }) {
  const t = useTranslations("importer");
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={t("reviewRemoveRow")}
      className="flex h-9 w-9 flex-none items-center justify-center rounded-[9px] text-subtle transition hover:bg-track hover:text-danger"
    >
      <Trash2 size={15} strokeWidth={2} />
    </button>
  );
}

/** Edit the amount magnitude with the locale-aware money helpers, preserving the
 *  row's sign. At rest it shows the fully formatted signed amount (−$64.20); on
 *  focus it drops to the editable magnitude. Money conversion stays inside
 *  lib/format — the component never does cents math. */
function AmountInput({
  row,
  onEdit,
  locale,
  money,
  align = "right",
  width = "w-full",
}: Pick<RowProps, "row" | "onEdit" | "locale" | "money"> & {
  align?: "left" | "right";
  width?: string;
}) {
  const t = useTranslations("importer");
  const [draft, setDraft] = useState<string | null>(null);
  const sign = row.amountCents < 0 ? -1 : 1;
  const focused = draft !== null;
  const display = focused ? draft : money(row.amountCents);
  return (
    <input
      type="text"
      inputMode="decimal"
      aria-label={t("reviewAmount")}
      value={display}
      onFocus={() => setDraft(formatBudgetInput(Math.abs(row.amountCents), locale))}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        const magnitude = parseMoneyInput(draft ?? "", locale);
        if (magnitude !== null) onEdit(row.clientId, { amountCents: sign * magnitude });
        setDraft(null);
      }}
      className={`${fieldClass} ${width} tabular-nums ${align === "right" ? "text-right" : ""} ${
        sign < 0 ? "text-ink" : "text-green"
      } font-semibold`}
    />
  );
}

function DateInput({ row, onEdit }: Pick<RowProps, "row" | "onEdit">) {
  const t = useTranslations("importer");
  return (
    <input
      type="date"
      aria-label={t("reviewDate")}
      value={row.occurredAt}
      onChange={(e) => onEdit(row.clientId, { occurredAt: e.target.value })}
      className={`${fieldClass} w-full tabular-nums`}
    />
  );
}

function CategoryField({
  row,
  categories,
  onEdit,
}: Pick<RowProps, "row" | "categories" | "onEdit">) {
  const t = useTranslations("importer");
  return (
    <TransactionCategoryPicker
      categories={categories}
      value={row.suggestedCategoryId ?? ""}
      onChange={(value) => onEdit(row.clientId, { suggestedCategoryId: value || null })}
      label={t("reviewCategory")}
      placeholder={t("reviewUncategorized")}
      required={false}
      disabled={false}
      invalid={false}
      className={`${fieldClass} w-full text-left`}
    />
  );
}

/** Informational chips: AI-suggested category, and a likely-duplicate warning. */
function RowBadges({ row }: { row: ReviewRow }) {
  const t = useTranslations("importer");
  if (row.categorySource !== "ai" && !row.duplicate) return null;
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
      {row.categorySource === "ai" && (
        <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-[10.5px] font-semibold text-primary-dark">
          <Sparkles size={10} strokeWidth={2.4} aria-hidden="true" />
          {t("aiBadge")}
        </span>
      )}
      {row.duplicate && (
        <span className="inline-flex items-center gap-1 rounded-full bg-track px-2 py-0.5 text-[10.5px] font-semibold text-muted">
          <Copy size={10} strokeWidth={2.4} aria-hidden="true" />
          {t("reviewDuplicate")}
        </span>
      )}
    </div>
  );
}
