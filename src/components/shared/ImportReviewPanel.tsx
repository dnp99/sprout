"use client";
import { useMemo, useState } from "react";
import { Sparkles, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { EntitySymbol } from "@/components/ui/EntitySymbol";
import type { TransactionCategoryOption } from "./TransactionEntryForm";
import {
  AmountCell,
  CategoryCell,
  DateCell,
  DuplicateTag,
  MerchantCell,
  type EditRow,
} from "./import-review/ReviewCells";
import { CategorySourceKey } from "./import-review/CategorySourceMark";
import { ReviewFilterChips } from "./import-review/ReviewFilterChips";
import { matchesReviewFilter, reviewSummary, type ReviewFilter } from "@/lib/import/display";
import type { AppLocale } from "@/lib/locale";
import type { ReviewRow } from "@/lib/import/types";

/** Step 3 of the import stepper (plan 034): the full, editable review list.
 *  Desktop mirrors the Transactions table (same column order, header style,
 *  row height and category symbol) so rows look the same before and after
 *  import; mobile uses transaction-like cards. Cells read as text and edit on
 *  click. Filter chips surface the rows that need attention first.
 *  Presentational — rows, edits and AI status come from the import hook. */
export interface ImportReviewPanelProps {
  rows: ReviewRow[];
  categories: TransactionCategoryOption[];
  onEdit: EditRow;
  onRemove: (clientId: string) => void;
  aiStatus: "idle" | "loading" | "ready" | "error";
  variant: "table" | "cards";
  /** False where income has no category (groups); see CategoryCell. */
  categorizeIncome?: boolean;
  locale: AppLocale;
  money: (cents: number) => string;
}

/** The Transactions grid (`TRANSACTION_GRID`), with the row number where
 *  Transactions has its selection checkbox:
 *  # · merchant · category · date · amount · remove. */
const REVIEW_GRID =
  "grid grid-cols-[32px_minmax(140px,1.8fr)_minmax(130px,1.3fr)_minmax(90px,0.8fr)_110px_44px] items-center";

export function ImportReviewPanel(props: ImportReviewPanelProps) {
  const { rows, aiStatus, variant } = props;
  const t = useTranslations("importer");
  const [filter, setFilter] = useState<ReviewFilter>("all");
  const { counts } = useMemo(() => reviewSummary(rows), [rows]);
  // A filter that empties (e.g. the last uncategorized row got a category)
  // falls back to All rather than leaving a blank list.
  const active = counts[filter] > 0 ? filter : "all";
  // Row numbers are positions in the full list, so "row 12" stays row 12 when
  // a filter is on (it renumbers only when a row is removed).
  const numbered = rows.map((row, i) => ({ row, number: i + 1 }));
  const visible =
    active === "all" ? numbered : numbered.filter(({ row }) => matchesReviewFilter(row, active));

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ReviewFilterChips counts={counts} value={active} onChange={setFilter} />
        <AiStatus status={aiStatus} />
      </div>
      <CategorySourceKey rows={rows} />

      {rows.length === 0 ? (
        <div className="mt-4 rounded-[14px] border border-edge bg-bg p-6 text-center text-[13px] font-medium text-muted">
          {t("reviewEmpty")}
        </div>
      ) : variant === "table" ? (
        <div className="mt-3 overflow-x-auto rounded-[14px] border border-edge">
          <div
            className={`${REVIEW_GRID} h-10 select-none px-3 text-[11px] font-semibold uppercase tracking-[.03em] text-muted`}
          >
            <span className="pr-1 text-right">#</span>
            <span className="pl-[41px]">{t("reviewMerchant")}</span>
            <span>{t("reviewCategory")}</span>
            <span>{t("reviewDate")}</span>
            <span className="pr-2 text-right">{t("reviewAmount")}</span>
            <span className="sr-only">{t("remove")}</span>
          </div>
          {visible.map(({ row, number }) => (
            <TableRow key={row.clientId} row={row} number={number} {...props} />
          ))}
        </div>
      ) : (
        <div className="record-list record-list-connected mt-3 flex flex-col gap-1">
          {visible.map(({ row, number }) => (
            <CardRow key={row.clientId} row={row} number={number} {...props} />
          ))}
        </div>
      )}
    </div>
  );
}

type RowProps = ImportReviewPanelProps & { row: ReviewRow; number: number };

/** Muted, tabular row number (aria-hidden: the position adds nothing for
 *  screen readers, which already announce list position). */
function RowNumber({ number, className = "" }: { number: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`text-right text-[11.5px] font-medium tabular-nums text-subtle ${className}`}
    >
      {number}
    </span>
  );
}

function categoryEmoji(row: ReviewRow, categories: TransactionCategoryOption[]) {
  return categories.find((c) => c.id === row.suggestedCategoryId)?.emoji ?? "";
}

/** Desktop: one Transactions-style row (56px, hairline divider, hover tint). */
function TableRow({
  row,
  number,
  categories,
  categorizeIncome,
  onEdit,
  onRemove,
  locale,
  money,
}: RowProps) {
  return (
    <div
      className={`${REVIEW_GRID} group min-h-14 border-t border-edge px-3 transition hover:bg-track`}
    >
      <RowNumber number={number} className="pr-1" />
      <div className="flex min-w-0 items-center gap-[11px] pr-2">
        <span className="flex h-[30px] w-[30px] flex-none items-center justify-center text-[18px] text-muted">
          <EntitySymbol emoji={categoryEmoji(row, categories)} />
        </span>
        {/* flex-1 so the name (and its edit box) use the whole column. */}
        <span className="flex min-w-0 flex-1 items-center gap-1.5">
          <MerchantCell row={row} onEdit={onEdit} />
          <DuplicateTag row={row} />
        </span>
      </div>
      <div className="min-w-0 pr-2">
        <CategoryCell
          row={row}
          categories={categories}
          categorizeIncome={categorizeIncome}
          onEdit={onEdit}
        />
      </div>
      <div className="min-w-0 pr-2">
        <DateCell row={row} onEdit={onEdit} locale={locale} />
      </div>
      <div className="flex justify-end">
        <AmountCell row={row} onEdit={onEdit} locale={locale} money={money} />
      </div>
      <RemoveRowButton onClick={() => onRemove(row.clientId)} />
    </div>
  );
}

/** Mobile: the Transactions list row — symbol, bold name over a muted
 *  "Category · Date" line, amount, then remove where Transactions has its ⋯
 *  menu. Built from the same record-row classes, so every palette (cozy pills,
 *  connected hairline lists) styles both lists alike. */
function CardRow({
  row,
  number,
  categories,
  categorizeIncome,
  onEdit,
  onRemove,
  locale,
  money,
}: RowProps) {
  return (
    <article className="record-row cozy-transaction-row flex items-center gap-3 rounded-pill bg-card px-[15px] py-1.5">
      <RowNumber number={number} className="-mr-1 w-5 flex-none" />
      <span className="transaction-row-icon shrink-0 text-xl leading-none">
        <EntitySymbol emoji={categoryEmoji(row, categories)} />
      </span>
      <div className="flex min-h-14 min-w-0 flex-1 flex-col justify-center gap-0.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <MerchantCell row={row} onEdit={onEdit} inline />
          <DuplicateTag row={row} />
        </div>
        <div className="flex min-w-0 items-center gap-1 text-meta text-muted">
          {/* The category keeps its width; the line truncates after it. */}
          <span className="flex min-w-0 shrink-[0.2] items-center">
            <CategoryCell
              row={row}
              categories={categories}
              categorizeIncome={categorizeIncome}
              onEdit={onEdit}
              inline
            />
          </span>
          <span aria-hidden="true">·</span>
          <DateCell row={row} onEdit={onEdit} locale={locale} inline />
        </div>
      </div>
      <AmountCell row={row} onEdit={onEdit} locale={locale} money={money} inline />
      <RemoveRowButton onClick={() => onRemove(row.clientId)} />
    </article>
  );
}

function RemoveRowButton({ onClick }: { onClick: () => void }) {
  const t = useTranslations("importer");
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={t("reviewRemoveRow")}
      title={t("reviewRemoveRow")}
      className="flex h-11 w-11 flex-none items-center justify-center rounded-[10px] text-muted transition-colors hover:bg-track hover:text-danger focus-visible:text-danger"
    >
      <Trash2 size={15} strokeWidth={2} />
    </button>
  );
}

function AiStatus({ status }: { status: ImportReviewPanelProps["aiStatus"] }) {
  const t = useTranslations("importer");
  if (status === "loading")
    return (
      <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-primary-dark">
        <Sparkles size={13} strokeWidth={2.2} className="animate-pulse" aria-hidden="true" />
        {t("aiRunning")}
      </span>
    );
  if (status === "ready")
    return (
      <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted">
        <Sparkles size={13} strokeWidth={2.2} className="text-primary" aria-hidden="true" />
        {t("aiReady")}
      </span>
    );
  return null;
}
