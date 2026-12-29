"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { TransactionFilterOverlay } from "./TransactionFilterOverlay";
import { PhoneLedgerActions } from "./PhoneLedgerActions";
import { EntitySymbol } from "@/components/ui/EntitySymbol";
import { Pill } from "@/components/ui/Pill";
import type { ActiveFilterChip } from "./TransactionFilterChips";

type DesktopTransactionToolbar = {
  primary: ReactNode;
  types: ReactNode;
  tools?: ReactNode;
  /** Stands at the end of the row, after sorting: Saved, or Split & settle in a group. */
  end?: ReactNode;
};

export type { DesktopTransactionToolbar };

/** Live search remains immediate; advanced controls open without reflowing results. */
export function SearchDialog({
  query,
  onQueryChange,
  children,
  disabled = false,
  shortcut = false,
  placeholder,
  activeFilters = [],
  onClearAll,
  onOpenFilters,
  desktopToolbar,
  compact = false,
  sort,
}: {
  query: string;
  onQueryChange: (query: string) => void;
  children?: ReactNode | ((onClose: () => void) => ReactNode);
  disabled?: boolean;
  shortcut?: boolean;
  placeholder?: string;
  onClearAll?: () => void;
  onOpenFilters?: () => void;
  desktopToolbar?: DesktopTransactionToolbar;
  activeFilters?: ActiveFilterChip[];
  /** Phones: search and filters become icons in the header's month row. */
  compact?: boolean;
  /** Phones: the sort button, between the search and filter icons. */
  sort?: ReactNode;
}) {
  const t = useTranslations("txns");
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const searchOpen = searching || !!query;
  useEffect(() => {
    if (!shortcut || disabled) return;
    const focus = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        event.key === "/" &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !document.querySelector('[role="dialog"]') &&
        !(
          target instanceof HTMLElement &&
          (target.matches("input,textarea,select") || target.isContentEditable)
        )
      ) {
        event.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", focus);
    return () => window.removeEventListener("keydown", focus);
  }, [shortcut, disabled]);
  // The desktop toolbar is itself a card, so card-coloured controls would vanish
  // in the palettes without hairlines; phones place them straight on the canvas.
  const controlFill = desktopToolbar ? "bg-bg" : "bg-card";
  const field = (
    <div
      className={`ledger-search-field flex transition-colors min-h-11 min-w-0 flex-1 items-center gap-2 rounded-[10px] border border-edge ${controlFill} px-3 focus-within:border-primary`}
    >
      <Search size={17} className="shrink-0 text-muted" aria-hidden="true" />
      <input
        ref={input}
        autoFocus={compact && searching}
        type="search"
        maxLength={120}
        disabled={disabled}
        aria-label={t("searchPlaceholder")}
        placeholder={placeholder ?? t("searchPlaceholder")}
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
        className="ledger-search-input min-h-11 min-w-0 flex-1 border-0 bg-transparent text-control text-ink outline-none placeholder:text-muted"
      />
      {query && (
        <button
          type="button"
          disabled={disabled}
          aria-label={t("clearSearch")}
          onClick={() => {
            onQueryChange("");
            input.current?.focus();
          }}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[8px] text-muted hover:bg-track"
        >
          <X size={16} />
        </button>
      )}
    </div>
  );
  const filterButton = children && (
    <button
      type="button"
      disabled={disabled}
      aria-label={
        activeFilters.length ? t("activeFilters", { count: activeFilters.length }) : t("filters")
      }
      aria-expanded={filtersOpen}
      ref={trigger}
      aria-haspopup="dialog"
      onClick={() => {
        trigger.current?.focus();
        if (!filtersOpen) onOpenFilters?.();
        setFiltersOpen(!filtersOpen);
      }}
      className={`ledger-tool-button relative flex h-11 shrink-0 transition-colors ${desktopToolbar ? "gap-2 px-3 text-[12px] font-semibold" : "w-11"} items-center justify-center rounded-[10px] border border-edge ${filtersOpen ? "bg-primary-soft text-primary" : `${controlFill} text-muted`}`}
    >
      <SlidersHorizontal size={17} aria-hidden="true" />
      {desktopToolbar && t("filters")}
      {activeFilters.length > 0 && (
        <span
          aria-hidden="true"
          className={`flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-semibold text-onprimary ${desktopToolbar ? "" : "absolute -right-1 -top-1"}`}
        >
          {activeFilters.length}
        </span>
      )}
    </button>
  );
  return (
    // Empty when only the icons show, which mobile-transactions.css collapses.
    <div
      className="ledger-inline-search min-w-0 flex-1"
      data-desktop-toolbar={desktopToolbar ? "" : undefined}
    >
      {compact ? (
        <>
          <PhoneLedgerActions>
            <button
              type="button"
              disabled={disabled}
              aria-label={t("searchPlaceholder")}
              title={t("searchPlaceholder")}
              aria-expanded={searchOpen}
              onClick={() => {
                // Hiding a live query would leave results narrowed for no visible reason.
                if (query) onQueryChange("");
                setSearching(!searchOpen);
              }}
              className={`ledger-tool-button flex h-11 w-11 shrink-0 transition-colors items-center justify-center rounded-[10px] border border-edge ${searchOpen ? "bg-primary-soft text-primary" : "bg-card text-muted"}`}
            >
              <Search size={17} aria-hidden="true" />
            </button>
            {sort}
            {filterButton}
          </PhoneLedgerActions>
          {searchOpen && <div className="flex">{field}</div>}
        </>
      ) : (
        <div className="flex min-w-0 items-center gap-2">
          {field}
          {filterButton}
          {desktopToolbar?.primary}
        </div>
      )}
      {desktopToolbar && (
        <div className="desktop-ledger-secondary flex flex-wrap items-center justify-between gap-2">
          {desktopToolbar.types}
          <div className="desktop-transaction-tools flex flex-wrap items-center gap-2">
            {desktopToolbar.tools}
            {desktopToolbar.end}
          </div>
        </div>
      )}
      {activeFilters.length > 0 && (
        <div
          className={`pill-row flex flex-wrap items-center ${compact && !searchOpen ? "" : "mt-2"}`}
        >
          {activeFilters.map((filter) => (
            <Pill
              key={filter.id}
              removable
              disabled={disabled}
              onClick={filter.onClear}
              aria-label={t("removeFilter", { label: filter.description ?? filter.label })}
              icon={filter.icon && <EntitySymbol emoji={filter.icon.emoji} size={12} />}
            >
              <span className="truncate">{filter.label}</span>
            </Pill>
          ))}
          {activeFilters.length > 1 && onClearAll && (
            <button
              type="button"
              disabled={disabled}
              onClick={onClearAll}
              className="pill-clear relative px-1 text-muted underline"
            >
              {t("clearFilters")}
            </button>
          )}
        </div>
      )}
      {filtersOpen && !disabled && (
        <TransactionFilterOverlay anchor={trigger} onClose={() => setFiltersOpen(false)}>
          {typeof children === "function" ? children(() => setFiltersOpen(false)) : children}
        </TransactionFilterOverlay>
      )}
    </div>
  );
}
