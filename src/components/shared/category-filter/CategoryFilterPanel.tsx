"use client";
import { useRef, useState } from "react";
import { ChevronLeft, SlidersHorizontal, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Popover } from "@/components/ui/Popover";
import { CategoryFilterSearch, CategoryFilterTree, type FilterItem } from "./CategoryFilterTree";
import type { categoryFilterIndex, categoryFilterView } from "./model";
import type { useCategoryDisclosure } from "./useCategoryDisclosure";

export type { FilterItem };
export function CategoryFilterPanel({
  title,
  allLabel,
  index,
  view,
  disclosure,
  activeId,
  totalCount,
  counts,
  query,
  onQuery,
  onSelect,
  hideEmpty,
  onHideEmpty,
  closeLabel,
  onClose,
  mobile,
}: {
  title: string;
  allLabel: string;
  index: ReturnType<typeof categoryFilterIndex<FilterItem>>;
  view: ReturnType<typeof categoryFilterView>;
  disclosure: ReturnType<typeof useCategoryDisclosure>;
  activeId: string;
  totalCount: number;
  counts: ReadonlyMap<string, number>;
  query: string;
  onQuery: (query: string) => void;
  onSelect: (id: string) => void;
  hideEmpty: boolean;
  onHideEmpty: (value: boolean) => void;
  closeLabel: string;
  onClose: () => void;
  mobile: boolean;
}) {
  const t = useTranslations("transactionFilterRail");
  const [preferences, setPreferences] = useState(false);
  const preferencesTrigger = useRef<HTMLButtonElement>(null);
  return (
    <div
      className="category-filter-panel"
      onKeyDown={(event) => {
        if (preferences && event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          setPreferences(false);
          preferencesTrigger.current?.focus();
        }
      }}
    >
      <header className="category-filter-header">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-body font-semibold text-ink">{title}</h2>
          <div className="flex items-center">
            <Popover className="static" open={preferences} onClose={() => setPreferences(false)}>
              <button
                type="button"
                ref={preferencesTrigger}
                className="category-filter-icon"
                aria-label={t("preferences")}
                title={t("preferences")}
                aria-expanded={preferences}
                onClick={() => setPreferences(!preferences)}
              >
                <SlidersHorizontal size={15} />
              </button>
              {preferences && (
                <div className="category-filter-preferences">
                  <label className="flex min-h-11 cursor-pointer items-center gap-2 text-label">
                    <input
                      type="checkbox"
                      checked={hideEmpty}
                      onChange={(e) => onHideEmpty(e.target.checked)}
                    />
                    {t("hideEmpty")}
                  </label>
                </div>
              )}
            </Popover>
            <button
              type="button"
              onClick={onClose}
              aria-label={closeLabel}
              title={closeLabel}
              className={`category-filter-icon ${mobile ? "" : "category-filter-collapse"}`}
            >
              {mobile ? <X size={17} /> : <ChevronLeft size={16} />}
            </button>
          </div>
        </div>
        <CategoryFilterSearch title={title} query={query} onQuery={onQuery} />
      </header>
      <CategoryFilterTree
        allLabel={allLabel}
        index={index}
        view={view}
        disclosure={disclosure}
        activeId={activeId}
        totalCount={totalCount}
        counts={counts}
        query={query}
        onSelect={onSelect}
        hideEmpty={hideEmpty}
      />
    </div>
  );
}
