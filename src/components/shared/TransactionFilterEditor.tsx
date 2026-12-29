"use client";
import { useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useDesktop } from "@/hooks/useDesktop";
import { useTransactionFieldVisibility } from "@/hooks/useTransactionFieldVisibility";
import { FilterCategoryPicker } from "./FilterCategoryPicker";
import { FilterScrollHint } from "./FilterScrollHint";
import { Toggle } from "@/components/ui/controls";
import { Select } from "@/components/ui/Select";
import { SearchDateScope } from "./SearchDateScope";
import { TransactionScopeSwitch } from "./TransactionScopeSwitch";
import type { TransactionScope } from "@/lib/transactions/scoped-filter";
import { useFormatters } from "@/i18n/useFormatters";
import {
  resetFilterDraft,
  validFilterDraft,
  withDraftKind,
  type FilterDraft,
} from "@/lib/transactions/filter-draft";

export interface FilterOption {
  value: string;
  label: string;
  /** Category options only: short name, parent and icon, so applied chips can
   * collapse a whole parent and show the category's symbol (plan 038). */
  name?: string;
  parentId?: string | null;
  emoji?: string;
  color?: string;
  /** Belongs to the option above it, so it is indented in the list. */
  nested?: boolean;
}
export interface FilterConfig {
  multipleCategories?: boolean;
  categoryLabel?: string;
  categories: FilterOption[];
  payers?: FilterOption[];
  sorts: FilterOption[];
  quick: FilterOption[];
  businesses?: FilterOption[];
  sources?: FilterOption[];
  /** Which bank, or none, records came from. */
  origins?: FilterOption[];
  month: string;
  defaultMonth?: boolean;
  /** Present where the panel chooses the type (phones). Returns the options for a
   * type, so the fields follow the draft before it is applied. */
  forKind?: (kind: TransactionScope) => FilterConfig;
}
export const filterField =
  "min-h-11 w-full rounded-[8px] border border-edge bg-card px-3 text-control text-ink";
/** Filled: Cozy and light Elegant have no visible outline to mark the box. */
const filterInput = filterField.replace("bg-card", "bg-track");

/** One mounted draft per open session; adapters commit only on valid submission. */
export function TransactionFilterEditor({
  applied,
  config: appliedConfig,
  onApply,
  onClose,
  savedViewList,
  saveViewFields,
}: {
  applied: FilterDraft;
  config: FilterConfig;
  onApply: (draft: FilterDraft) => void;
  onClose: () => void;
  savedViewList?: ReactNode;
  saveViewFields?: (draft: FilterDraft, valid: boolean) => ReactNode;
}) {
  const t = useTranslations("txns"),
    g = useTranslations("groups"),
    b = useTranslations("businessActivity");
  const fmt = useFormatters();
  const desktop = useDesktop();
  const scrollRef = useRef<HTMLDivElement>(null);
  const categoryRef = useRef<HTMLButtonElement>(null);
  const [pickingCategory, setPickingCategory] = useState(false);
  useTransactionFieldVisibility(scrollRef, !desktop);
  const [draft, setDraft] = useState(applied);
  const config = appliedConfig.forKind?.(draft.kind) ?? appliedConfig;
  const [dateRevision, setDateRevision] = useState(0);
  const patch = (value: Partial<FilterDraft>) => setDraft((old) => ({ ...old, ...value }));
  const valid = validFilterDraft(draft, fmt.locale);
  const choose = (
    label: string,
    key: "payer" | "sort" | "business" | "period" | "source" | "origin",
    options: FilterOption[],
  ) => (
    <label className="grid min-w-0 gap-1.5 text-label text-muted">
      <span>{label}</span>
      <Select
        aria-label={label}
        className={filterField}
        value={draft[key]}
        onChange={(e) => patch({ [key]: e.target.value })}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} data-nested={o.nested}>
            {o.label}
          </option>
        ))}
      </Select>
    </label>
  );
  const categoryTitle = config.categoryLabel ?? t("category");
  const allCategories = config.categoryLabel ? t("allIncomeSources") : t("allCategories");
  const categorySummary =
    draft.categories
      .map((id) => config.categories.find((o) => o.value === id)?.label)
      .filter(Boolean)
      .join(", ") || allCategories;
  const closePicker = () => {
    // The form is hidden until this commits; a hidden button can't take focus.
    flushSync(() => setPickingCategory(false));
    categoryRef.current?.focus();
  };
  const categoryField = config.categories.length > 0 && (
    <div className="grid min-w-0 gap-1.5 text-label text-muted">
      <span>{categoryTitle}</span>
      <button
        ref={categoryRef}
        type="button"
        aria-label={`${categoryTitle}: ${categorySummary}`}
        className={`themed-select-trigger ${filterField}`}
        onClick={() => setPickingCategory(true)}
      >
        <span className="min-w-0 flex-1 truncate text-left">{categorySummary}</span>
        <ChevronRight size={14} strokeWidth={2} aria-hidden="true" className="shrink-0" />
      </button>
    </div>
  );
  const kindField = config.forKind && (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-label text-muted">{t("transactionScope")}</legend>
      <TransactionScopeSwitch
        value={draft.kind}
        onChange={(kind) => setDraft((old) => withDraftKind(old, kind))}
      />
    </fieldset>
  );
  const amountFields = (
    <fieldset>
      <legend className="mb-1.5 text-label text-muted">
        {t("amountRange")} ({fmt.money(0, { forceCents: true })})
      </legend>
      <div className="grid grid-cols-2 gap-2">
        {(["min", "max"] as const).map((key) => (
          <label key={key} className="grid min-w-0 gap-1 text-label text-muted">
            {t(key)}
            <input
              type="text"
              inputMode="decimal"
              autoComplete="off"
              aria-label={t(key)}
              value={draft[key]}
              aria-invalid={!valid || undefined}
              aria-describedby={!valid ? "filter-validation" : undefined}
              className={filterInput}
              onChange={(e) => patch({ [key]: e.target.value })}
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
  const dateFields = (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-label text-muted">{t("dateRange")}</legend>
      <SearchDateScope
        key={dateRevision}
        from={draft.from}
        to={draft.to}
        month={config.month}
        monthScope={draft.scope}
        onChange={(from, to, scope = "all") => patch({ from, to, scope })}
      />
      {!draft.from && !draft.to && (
        <p className="mt-2 text-meta text-muted">
          {t("dateScopeHint", {
            scope: draft.scope === "all" ? g("allDates") : fmt.monthKey(config.month),
          })}
        </p>
      )}
    </fieldset>
  );
  const quickToggles = (
    <div className="space-y-1">
      {config.quick.map((o) => (
        <div key={o.value} className="flex min-h-11 items-center justify-between gap-2 text-body">
          <span className="min-w-0 break-words">{o.label}</span>
          <Toggle
            label={o.label}
            on={draft.quick === o.value}
            onClick={() => patch({ quick: draft.quick === o.value ? "" : o.value })}
          />
        </div>
      ))}
    </div>
  );
  const businessFields = config.businesses && (
    <>
      {choose(b("filter"), "business", config.businesses)}
      {draft.business !== "all" &&
        choose(b("period"), "period", [
          { value: "month", label: b("selectedMonth") },
          { value: "all", label: b("allDates") },
        ])}
    </>
  );
  const payerField = config.payers && choose(g("paidBy"), "payer", config.payers);
  const sourceField = config.sources && choose(t("selectIncomeSource"), "source", config.sources);
  const originField = config.origins && choose(t("origin"), "origin", config.origins);
  const sortField = choose(t("sortLabel"), "sort", config.sorts);
  // Desktop pairs the fields so the whole form shows without scrolling; what to
  // match is on the left, when and how to list it on the right.
  const fields = desktop ? (
    <div className="grid grid-cols-2 items-start gap-x-6">
      <div className="min-w-0 space-y-4">
        {categoryField}
        {payerField}
        {sourceField}
        {originField}
        {businessFields}
        {amountFields}
      </div>
      <div className="min-w-0 space-y-4">
        {dateFields}
        {sortField}
        {quickToggles}
      </div>
    </div>
  ) : (
    <>
      {categoryField}
      {payerField}
      {sourceField}
      {originField}
      {amountFields}
      {sortField}
      {dateFields}
      {quickToggles}
      {businessFields}
    </>
  );
  return (
    <>
      {pickingCategory && (
        <FilterCategoryPicker
          title={categoryTitle}
          searchTitle={t(config.categoryLabel ? "incomeSourcesLabel" : "categoriesLabel")}
          allLabel={allCategories}
          options={config.categories}
          selected={draft.categories}
          multiple={config.multipleCategories}
          onChange={(categories) => patch({ categories })}
          onBack={closePicker}
          onClose={onClose}
        />
      )}
      {/* Hidden, not unmounted: the date control keeps its own unsaved state. */}
      <form
        hidden={pickingCategory}
        className="transaction-filter-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) {
            onApply(draft);
            onClose();
          }
        }}
      >
        <div ref={scrollRef} className="transaction-filter-fields slim-scrollbar">
          <div className="space-y-4">
            {kindField}
            {savedViewList}
            {fields}
            {!valid && (
              <p id="filter-validation" role="alert" className="text-body text-danger">
                {t("invalidFilterRange")}
              </p>
            )}
            {saveViewFields?.(draft, valid)}
          </div>
        </div>
        <FilterScrollHint scrollRef={scrollRef} />
        <div className="transaction-filter-footer bg-card">
          <button
            type="button"
            className={`action-button ${filterField} hover:bg-track`}
            onClick={() => {
              setDraft({
                ...resetFilterDraft(),
                scope: config.defaultMonth ? "month" : applied.scope,
              });
              setDateRevision((value) => value + 1);
            }}
          >
            {t("resetFilters")}
          </button>
          <button
            type="submit"
            disabled={!valid}
            className="action-button min-h-11 rounded-[8px] bg-primary px-3 text-control font-semibold text-onprimary hover:brightness-95 disabled:opacity-50"
          >
            {t("applyFilters")}
          </button>
        </div>
      </form>
    </>
  );
}
