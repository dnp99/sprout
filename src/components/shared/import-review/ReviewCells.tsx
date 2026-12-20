"use client";
import { useState } from "react";
import { Copy, Pencil, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { TransactionCategoryPicker } from "../TransactionCategoryPicker";
import type { TransactionCategoryOption } from "../TransactionEntryForm";
import { formatBudgetInput, parseMoneyInput } from "@/lib/format";
import {
  displayMerchant,
  formatImportDay,
  importDay,
  reviewNeedsCategory,
} from "@/lib/import/display";
import type { AppLocale } from "@/lib/locale";
import type { ReviewRow } from "@/lib/import/types";
import { DatePicker } from "@/components/ui/DatePicker";

/** Review-step cells read as plain text, like the Transactions table, and turn
 *  into an input only when clicked (or focused and activated by keyboard).
 *  Every field stays editable without the table looking like a form. */

export type EditRow = (clientId: string, patch: Partial<ReviewRow>) => void;

/** Shared look for a cell that can be edited. Quiet at rest so the table reads
 *  like Transactions; hovering the row (`group`) lifts every editable cell onto
 *  a card-coloured chip, and hovering the cell itself adds a primary outline
 *  and a pencil. Touch screens have no hover, so there the chip always shows.
 *  bg-card on the row's bg-track hover tint stays visible in every palette,
 *  including elegant light, where hairline borders are transparent. */
export const cellButtonClass =
  "group/cell inline-flex min-w-0 max-w-full cursor-text items-center gap-1.5 rounded-[8px] border border-transparent px-2 py-1 text-left outline-none transition group-hover:bg-card hover:!border-primary focus-visible:border-primary focus-visible:bg-card [@media(hover:none)]:bg-track";

/** Pencil that appears on the hovered or focused cell. Touch screens skip it:
 *  their always-on chip already marks the cell, and phone rows need the room. */
function EditHint() {
  return (
    <Pencil
      size={12}
      strokeWidth={2}
      aria-hidden="true"
      className="flex-none text-subtle opacity-0 transition group-hover/cell:opacity-100 group-focus-visible/cell:opacity-100 [@media(hover:none)]:hidden"
    />
  );
}

/** Phone list variant: the cells sit inside a Transactions-style row (bold
 *  name, muted "Category · Date" line), so instead of chips they carry a dotted
 *  underline — always on touch screens, on hover elsewhere. */
export const inlineButtonClass =
  "group/cell inline-flex min-w-0 max-w-full cursor-text items-center gap-1 text-left outline-none decoration-subtle decoration-dotted underline-offset-[3px] hover:underline focus-visible:underline [@media(hover:none)]:underline";

/** Props shared by every cell: `inline` picks the phone list look. */
type CellLook = { inline?: boolean };

export const cellInputClass =
  "w-full min-w-0 rounded-[8px] border border-primary bg-card px-2 py-1 text-ink outline-none";

/** Merchant: the tidied display name at rest; the stored text while editing, so
 *  editing never silently rewrites what the bank sent. */
export function MerchantCell({
  row,
  onEdit,
  inline = false,
}: CellLook & {
  row: ReviewRow;
  onEdit: EditRow;
}) {
  const t = useTranslations("importer");
  const [draft, setDraft] = useState<string | null>(null);
  const shown = displayMerchant(row.merchant);
  if (draft !== null) {
    const commit = () => {
      const next = draft.trim();
      if (next && next !== row.merchant) onEdit(row.clientId, { merchant: next });
      setDraft(null);
    };
    return (
      <input
        autoFocus
        aria-label={t("reviewMerchant")}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
          if (e.key === "Escape") setDraft(null);
        }}
        className={`${cellInputClass} flex-1 ${inline ? "text-sm font-bold" : "-ml-2 text-[13.5px] font-semibold"}`}
      />
    );
  }
  return (
    <button
      type="button"
      onClick={() => setDraft(row.merchant)}
      title={row.merchant !== shown ? row.merchant : t("reviewClickToEdit")}
      aria-label={`${t("reviewMerchant")}: ${shown}`}
      className={
        inline
          ? `${inlineButtonClass} text-sm font-bold text-ink`
          : `${cellButtonClass} -ml-2 text-[13.5px] font-semibold text-ink`
      }
    >
      <span className="truncate">{shown}</span>
      <EditHint />
    </button>
  );
}

/** Amount: the formatted signed amount at rest; the magnitude while editing.
 *  The row keeps its sign, and money conversion stays inside lib/format. */
export function AmountCell({
  row,
  onEdit,
  locale,
  money,
  align = "right",
  inline = false,
}: CellLook & {
  row: ReviewRow;
  onEdit: EditRow;
  locale: AppLocale;
  money: (cents: number) => string;
  align?: "left" | "right";
}) {
  const t = useTranslations("importer");
  const [draft, setDraft] = useState<string | null>(null);
  const sign = row.amountCents < 0 ? -1 : 1;
  const tone = sign < 0 ? "text-ink" : "text-green";
  const alignClass = align === "right" ? "text-right" : "text-left";
  if (draft !== null) {
    const commit = () => {
      const magnitude = parseMoneyInput(draft, locale);
      if (magnitude !== null) onEdit(row.clientId, { amountCents: sign * magnitude });
      setDraft(null);
    };
    return (
      <input
        autoFocus
        inputMode="decimal"
        aria-label={t("reviewAmount")}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
          if (e.key === "Escape") setDraft(null);
        }}
        className={`${cellInputClass} ${alignClass} text-[13.5px] font-semibold tabular-nums`}
      />
    );
  }
  return (
    <button
      type="button"
      onClick={() => setDraft(formatBudgetInput(Math.abs(row.amountCents), locale))}
      title={t("reviewClickToEdit")}
      aria-label={`${t("reviewAmount")}: ${money(row.amountCents)}`}
      className={`${inline ? `${inlineButtonClass} text-sm` : `${cellButtonClass} text-[13.5px]`} ${alignClass} whitespace-nowrap font-semibold tabular-nums ${tone}`}
    >
      {!inline && <EditHint />}
      {money(row.amountCents)}
    </button>
  );
}

/** Date: "Dec 9" at rest (parsed as a local day, never shifted by UTC); the
 *  shared DatePicker, opened straight away, while editing. */
export function DateCell({
  row,
  onEdit,
  locale,
  inline = false,
}: CellLook & {
  row: ReviewRow;
  onEdit: EditRow;
  locale: AppLocale;
}) {
  const t = useTranslations("importer");
  const [editing, setEditing] = useState(false);
  const day = importDay(row.occurredAt);
  const label = day ? formatImportDay(day, locale) : row.occurredAt;
  if (editing) {
    return (
      <DatePicker
        autoFocus
        defaultOpen
        aria-label={t("reviewDate")}
        value={row.occurredAt}
        onChange={(e) => e.target.value && onEdit(row.clientId, { occurredAt: e.target.value })}
        onClose={() => setEditing(false)}
        className={`${cellInputClass} text-[12.5px] font-medium tabular-nums`}
      />
    );
  }
  return (
    <button
      type="button"
      onClick={() => setEditing(true)}
      title={t("reviewClickToEdit")}
      aria-label={`${t("reviewDate")}: ${label}`}
      className={
        inline
          ? `${inlineButtonClass} whitespace-nowrap text-meta text-muted`
          : `${cellButtonClass} -ml-2 whitespace-nowrap text-[12.5px] font-medium text-muted`
      }
    >
      {label}
      {!inline && <EditHint />}
    </button>
  );
}

/** Category: the same hierarchy picker as entry forms, styled like the
 *  Transactions table's inline picker. Expenses without a category get the
 *  highlighted "Categorize…" pill; an AI pick carries a small sparkle. */
export function CategoryCell({
  row,
  categories,
  onEdit,
  inline = false,
  categorizeIncome = true,
}: CellLook & {
  row: ReviewRow;
  categories: TransactionCategoryOption[];
  onEdit: EditRow;
  /** Groups keep expense categories off income, so there is nothing to pick. */
  categorizeIncome?: boolean;
}) {
  const t = useTranslations("importer");
  const tAdd = useTranslations("addFlow");
  const needs = reviewNeedsCategory(row);
  if (!categorizeIncome && row.kind === "income")
    return (
      <span className={inline ? "text-meta text-muted" : "text-[12px] font-medium text-muted"}>
        {tAdd("income")}
      </span>
    );
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <span className="min-w-0 max-w-full">
        <TransactionCategoryPicker
          categories={categories}
          value={row.suggestedCategoryId ?? ""}
          onChange={(value) =>
            onEdit(row.clientId, {
              suggestedCategoryId: value || null,
              // A manual pick is the user's, not the AI's.
              categorySource: value ? "explicit" : null,
            })
          }
          label={t("reviewCategory")}
          placeholder={needs ? tAdd("categorize") : t("reviewUncategorized")}
          required={false}
          disabled={false}
          invalid={false}
          className={inline ? inlineCategoryClass(needs) : tableCategoryClass(needs)}
        />
      </span>
      {row.categorySource === "ai" && (
        <span title={t("reviewAiSuggested")} className="flex-none text-primary">
          <Sparkles size={13} strokeWidth={2.2} aria-label={t("reviewAiSuggested")} />
        </span>
      )}
    </span>
  );
}

/** Table: the Transactions inline-picker look (hairline pill). */
function tableCategoryClass(needs: boolean) {
  return `max-w-full rounded-[8px] border py-1 pl-2.5 pr-2 text-[12px] font-semibold outline-none transition ${
    needs
      ? "border-soft-border bg-primary-soft text-primary"
      : "border-edge bg-transparent text-ink hover:border-soft-border hover:bg-track focus:border-primary"
  }`;
}

/** Phone list: plain muted text in the subtitle line, dotted-underlined like the
 *  other cells (no chevron, to save room); only a missing category stays a
 *  highlighted pill with its chevron so it still stands out. */
function inlineCategoryClass(needs: boolean) {
  return `max-w-full gap-0.5 outline-none [&>svg]:h-3 [&>svg]:w-3 ${
    needs
      ? "rounded-full bg-primary-soft px-2 py-0.5 text-[11.5px] font-semibold text-primary"
      : "text-meta text-muted [&>svg]:hidden decoration-subtle decoration-dotted underline-offset-[3px] hover:underline [@media(hover:none)]:underline"
  }`;
}

/** Inline "possible duplicate" marker beside the merchant. */
export function DuplicateTag({ row }: { row: ReviewRow }) {
  const t = useTranslations("importer");
  if (!row.duplicate) return null;
  return (
    <span className="inline-flex flex-none items-center gap-1 rounded-full bg-track px-2 py-0.5 text-[10.5px] font-semibold text-muted">
      <Copy size={10} strokeWidth={2.4} aria-hidden="true" />
      {t("reviewDuplicate")}
    </span>
  );
}
