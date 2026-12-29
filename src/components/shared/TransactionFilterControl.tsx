"use client";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import { filterAmount, resetFilterDraft, type FilterDraft } from "@/lib/transactions/filter-draft";
import { ArrowDownUp } from "lucide-react";
import { Select } from "@/components/ui/Select";
import { ToolTip } from "./ToolLabel";
import { SearchDialog, type DesktopTransactionToolbar } from "./SearchDialog";
import { TransactionFilterEditor, type FilterConfig } from "./TransactionFilterEditor";
import { transactionFilterChips } from "./TransactionFilterChips";
import { formatShortDateYear } from "@/lib/format";
import { validSearchDate } from "@/lib/search-dates";

/** Ledger adapters own applied state; this control owns only an ephemeral draft. */
export function TransactionFilterControl({
  applied,
  config,
  query,
  onQueryChange,
  onApply,
  disabled,
  shortcut = true,
  savedViews,
  desktopToolbar,
  compact,
}: {
  applied: FilterDraft;
  config: FilterConfig;
  query: string;
  onQueryChange: (value: string) => void;
  onApply: (draft: FilterDraft) => void;
  disabled?: boolean;
  shortcut?: boolean;
  desktopToolbar?: DesktopTransactionToolbar;
  /** Phones: search and filters are icons beside the month. */
  compact?: boolean;
  savedViews?: {
    onOpen: () => void;
    list: (onClose: () => void) => ReactNode;
    save: (draft: FilterDraft, valid: boolean) => ReactNode;
    active?: { id: string; label: string; onClear: () => void };
  };
}) {
  const t = useTranslations("txns"),
    g = useTranslations("groups"),
    b = useTranslations("businessActivity");
  const fmt = useFormatters();
  const chips = transactionFilterChips(
    applied,
    config,
    {
      kinds: { expense: t("chipExpense"), income: t("chipIncome") },
      category: config.categoryLabel ?? t("category"),
      categoryWithChildren: (label) => t("categoryWithChildren", { label }),
      payer: g("paidBy"),
      min: t("min"),
      max: t("max"),
      date: t(applied.from && applied.from === applied.to ? "colDate" : "dateRange"),
      formatDate: (value) =>
        validSearchDate(value)
          ? formatShortDateYear(new Date(`${value}T12:00:00Z`), fmt.locale)
          : value,
      allDates: g("allDates"),
      sort: t("sortLabel"),
      business: b("filter"),
      source: t("selectIncomeSource"),
      origin: t("origin"),
    },
    onApply,
  ).map((chip) =>
    chip.id === "min" || chip.id === "max"
      ? {
          ...chip,
          label: `${t(chip.id)}: ${fmt.money(filterAmount(applied[chip.id], fmt.locale) ?? 0, { forceCents: true })}`,
        }
      : chip,
  );
  return (
    <SearchDialog
      desktopToolbar={
        desktopToolbar && {
          ...desktopToolbar,
          tools: (
            <>
              {desktopToolbar.tools}
              <Select
                aria-label={t("sortLabel")}
                leading={
                  <>
                    <ArrowDownUp size={16} strokeWidth={2} aria-hidden="true" />
                    <ToolTip collapse="medium">
                      {t("sortLabel")}:{" "}
                      {config.sorts.find((option) => option.value === applied.sort)?.label}
                    </ToolTip>
                  </>
                }
                className="ledger-sort-select"
                disabled={disabled}
                value={applied.sort}
                onChange={(event) => onApply({ ...applied, sort: event.target.value })}
              >
                {config.sorts.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </>
          ),
        }
      }
      compact={compact}
      query={query}
      onQueryChange={onQueryChange}
      shortcut={shortcut}
      disabled={disabled}
      activeFilters={savedViews?.active ? [savedViews.active] : chips}
      onOpenFilters={savedViews?.onOpen}
      onClearAll={() =>
        onApply({ ...resetFilterDraft(), scope: config.defaultMonth ? "month" : applied.scope })
      }
    >
      {(onClose) => (
        <TransactionFilterEditor
          key={JSON.stringify(applied)}
          applied={applied}
          config={config}
          onApply={onApply}
          onClose={onClose}
          savedViewList={savedViews?.list(onClose)}
          saveViewFields={savedViews?.save}
        />
      )}
    </SearchDialog>
  );
}
