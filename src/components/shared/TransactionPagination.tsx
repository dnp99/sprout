"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";

/** Compact paging can live inside a totals footer without taking another row. */
export function TransactionPagination({
  page,
  count,
  pageSize = 50,
  disabled,
  onChange,
}: {
  page: number;
  count: number;
  pageSize?: number;
  disabled: boolean;
  onChange: (page: number) => void;
}) {
  const t = useTranslations("groups");
  if (count <= pageSize) return null;
  return (
    <nav
      aria-label={t("pagination")}
      className="flex shrink-0 items-center justify-center gap-1 text-xs text-muted"
    >
      <button
        type="button"
        aria-label={t("previous")}
        title={t("previous")}
        disabled={disabled || page === 0}
        onClick={() => onChange(page - 1)}
        className="flex h-11 w-11 items-center justify-center rounded-[8px] hover:bg-track disabled:opacity-40"
      >
        <ChevronLeft size={16} />
      </button>
      <span aria-live="polite" className="whitespace-nowrap tabular-nums">
        {Math.min(page * pageSize + 1, count)}–{Math.min((page + 1) * pageSize, count)} / {count}
      </span>
      <button
        type="button"
        aria-label={t("next")}
        title={t("next")}
        disabled={disabled || (page + 1) * pageSize >= count}
        onClick={() => onChange(page + 1)}
        className="flex h-11 w-11 items-center justify-center rounded-[8px] hover:bg-track disabled:opacity-40"
      >
        <ChevronRight size={16} />
      </button>
    </nav>
  );
}
