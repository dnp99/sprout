"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Check, Plus, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useModalFocus } from "@/hooks/useModalFocus";
import { EntitySymbol } from "@/components/ui/EntitySymbol";
import { categoryLabel } from "@/lib/categories/labels";
import { categoryNamed, matchingCategories } from "@/lib/categories/suggestions";
import type { PickerPosition } from "@/lib/picker-position";
import { NewCategoryField } from "./NewCategoryField";
import type { TransactionCategoryOption } from "./TransactionEntryForm";

export type CategoryMenuChoices = {
  categories: TransactionCategoryOption[];
  value: string;
  /** The name comes along because a category created here isn't in the caller's list yet. */
  onChange: (value: string, name: string) => void;
  label: string;
  placeholder: string;
  required: boolean;
  /** Category ids to offer first. Asked only when the menu opens. */
  suggest?: () => string[];
  /** Adds a category and returns its id. Omitted where none can be made, e.g. income sources. */
  onCreate?: (name: string) => Promise<string>;
};

const headingClass = "px-3 py-1.5 text-label font-semibold text-muted";
const CHOICE = "[data-category-choice]";

/** The menu's contents: search, suggestions, every category under its parent, and
 *  New category. A popover beside its field on desktop, a full-height panel on phones. */
export function CategoryMenu({
  categories,
  value,
  onChange,
  label,
  placeholder,
  required,
  suggest,
  onCreate,
  onClose,
  context,
  dialogId,
  desktop,
  position,
}: CategoryMenuChoices & {
  onClose: () => void;
  context?: string;
  dialogId: string;
  desktop: boolean;
  position?: PickerPosition;
}) {
  const t = useTranslations("categoryPicker");
  const close = useTranslations("mobile");
  const ref = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const open = useRef(true);
  const suggestedTitle = useId();
  const [query, setQuery] = useState("");
  const [naming, setNaming] = useState(false);
  const [suggested] = useState(() =>
    (suggest?.() ?? []).flatMap((id) => categories.find((category) => category.id === id) ?? []),
  );
  // The editor owns mobile route history. The nested picker uses its focus
  // boundary without adding a same-route navigation that resets that draft.
  useModalFocus(ref, onClose, false);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);
  useEffect(() => {
    // Close on viewport/background movement instead of leaving a detached menu.
    const move = (event: Event) => {
      if (desktop && !(event.target instanceof Node && ref.current?.contains(event.target)))
        onClose();
    };
    window.addEventListener("resize", move);
    window.addEventListener("scroll", move, true);
    return () => {
      window.removeEventListener("resize", move);
      window.removeEventListener("scroll", move, true);
    };
  }, [desktop, onClose]);
  const searching = !!query.trim();
  const matches = searching ? matchingCategories(categories, query) : [];
  const ids = new Set(categories.map((category) => category.id));
  const parents = categories.filter(
    (category) => !category.parentId || !ids.has(category.parentId),
  );
  const choose = (id: string, name: string) => {
    onChange(id, name);
    onClose();
  };
  const create = async (name: string) => {
    const existing = categoryNamed(categories, name);
    const id = existing?.id ?? (await onCreate!(name));
    // Closed while it was being added: the category stays, the record is left alone.
    if (open.current) choose(id, existing?.name ?? name);
  };
  const stopNaming = () => {
    setNaming(false);
    search.current?.focus();
  };
  const moveFocus = (event: KeyboardEvent) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const rows = Array.from(ref.current?.querySelectorAll<HTMLElement>(CHOICE) ?? []);
    const at = rows.indexOf(document.activeElement as HTMLElement);
    if (at < 0 && event.target !== search.current) return;
    event.preventDefault();
    const next = at + (event.key === "ArrowDown" ? 1 : -1);
    if (next < 0) search.current?.focus();
    else rows[Math.min(next, rows.length - 1)]?.focus();
  };
  const row = (
    category: TransactionCategoryOption,
    { path = false, child = false, first = false } = {},
  ) => (
    <button
      key={category.id}
      type="button"
      data-category-choice=""
      onClick={() => choose(category.id, category.name)}
      className={`flex min-h-11 w-full min-w-0 items-center gap-3 rounded-[10px] py-2 pr-3 text-left text-control text-ink hover:bg-track focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary lg:min-h-9 lg:py-1.5 ${child ? "pl-9" : "pl-3"} ${first ? "bg-track" : ""}`}
      aria-pressed={value === category.id}
    >
      <EntitySymbol emoji={category.emoji ?? "🏷️"} />
      <span className="min-w-0 flex-1 break-words">
        {path ? categoryLabel(categories, category) : category.name}
      </span>
      {value === category.id && (
        <Check size={16} className="shrink-0 text-primary" aria-hidden="true" />
      )}
    </button>
  );
  let body: ReactNode;
  if (searching)
    body = matches.length ? (
      matches.map((category, index) => row(category, { path: true, first: index === 0 }))
    ) : (
      <p role="status" className="py-6 text-center text-body text-muted">
        {t("empty")}
      </p>
    );
  else
    body = (
      <>
        {suggested.length > 0 && (
          <>
            <div role="group" aria-labelledby={suggestedTitle} className="mb-2">
              <p id={suggestedTitle} className={headingClass}>
                {t("suggested")}
              </p>
              {suggested.map((category) => row(category, { path: true }))}
            </div>
            {/* Without this the list below would seem to repeat the suggestions. */}
            <p className={headingClass}>{t("all")}</p>
          </>
        )}
        {parents.map((parent) => (
          <div key={parent.id}>
            {row(parent)}
            {categories
              .filter((category) => category.parentId === parent.id)
              .map((child) => row(child, { child: true }))}
          </div>
        ))}
        {!required && value && (
          <button
            type="button"
            data-category-choice=""
            onClick={() => choose("", "")}
            className="mt-2 min-h-11 w-full rounded-[10px] px-3 text-left text-control text-muted hover:bg-track lg:min-h-9"
          >
            {placeholder}
          </button>
        )}
      </>
    );
  return (
    <div
      data-ledger-context={context}
      className={`${desktop ? "" : "modal-backdrop"} fixed inset-x-0 z-[120] flex justify-end`}
      style={{ top: "var(--app-viewport-top, 0px)", height: "var(--app-viewport-height, 100dvh)" }}
      onClick={(event) => {
        // React passes a portal's clicks on to the row the field sits in.
        event.stopPropagation();
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={ref}
        id={dialogId}
        data-transaction-category-picker=""
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={`flex flex-col border-edge bg-card text-ink shadow-2xl ${desktop ? "transaction-category-popover fixed overflow-hidden rounded-[14px] border" : "h-full w-full max-w-[440px] border-l"}`}
        style={
          desktop
            ? position
            : {
                paddingTop: "env(safe-area-inset-top)",
                paddingBottom: "env(safe-area-inset-bottom)",
              }
        }
        onKeyDown={moveFocus}
      >
        {!desktop && (
          <header className="flex min-h-16 shrink-0 items-center justify-between gap-3 border-b border-edge px-4">
            <h2 className="text-lg font-bold">{label}</h2>
            <button
              type="button"
              onClick={onClose}
              style={{ outlineOffset: "-2px" }}
              aria-label={close("close")}
              className="flex h-11 w-11 items-center justify-center rounded-full text-muted hover:bg-track"
            >
              <X size={20} />
            </button>
          </header>
        )}
        <div className="ledger-inline-search shrink-0 p-4 lg:p-2">
          <label className="ledger-search-field flex min-h-11 items-center gap-2 rounded-[10px] border border-edge bg-bg px-3">
            <Search size={18} className="shrink-0 text-muted" aria-hidden="true" />
            <input
              ref={search}
              type="search"
              // Phones wait for a tap, so the keyboard doesn't cover the list.
              data-initial-focus={desktop ? "" : undefined}
              aria-label={t("search")}
              placeholder={t("search")}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                // New results start at the first one, wherever the list was scrolled to.
                if (list.current) list.current.scrollTop = 0;
              }}
              onKeyDown={(event) => {
                if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
                // Never the surrounding form's Enter.
                event.preventDefault();
                event.stopPropagation();
                if (matches[0]) choose(matches[0].id, matches[0].name);
              }}
              className="ledger-search-input min-h-11 min-w-0 flex-1 bg-transparent text-control font-normal text-ink outline-none placeholder:text-muted"
            />
          </label>
        </div>
        <div
          ref={list}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4 lg:px-2 lg:pb-2"
        >
          {body}
        </div>
        {onCreate && (
          <div className="shrink-0 border-t border-edge px-4 py-2 lg:px-2 lg:py-1">
            {naming ? (
              <NewCategoryField
                initialName={query.trim()}
                onCreate={create}
                onCancel={stopNaming}
              />
            ) : (
              <button
                type="button"
                onClick={() => setNaming(true)}
                className="flex min-h-11 w-full items-center gap-3 rounded-[10px] px-3 text-left text-control font-medium text-primary hover:bg-track focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
              >
                <Plus size={18} strokeWidth={2} aria-hidden="true" />
                {t("newCategory")}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
