"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useDesktop } from "@/hooks/useDesktop";
import { useMobileBackLayer } from "@/hooks/useMobileBackLayer";
import { EntitySymbol } from "@/components/ui/EntitySymbol";
import { FilterDialogHeader } from "./FilterDialogHeader";
import { CategoryFilterSearch, CategoryFilterTree } from "./category-filter/CategoryFilterTree";
import { categoryFilterIndex, categoryFilterView } from "./category-filter/model";
import { toggleCategorySelection } from "./category-filter/selection";
import { useCategoryDisclosure } from "./category-filter/useCategoryDisclosure";
import type { FilterOption } from "./TransactionFilterEditor";

const noCounts = new Map<string, number>();

/** Category list that takes over the Filters dialog, so a long list never
 * scrolls inside the form. Choices edit the caller's draft; Escape and mobile
 * Back return to the form rather than closing Filters. */
export function FilterCategoryPicker({
  title,
  searchTitle,
  allLabel,
  options,
  selected,
  multiple,
  onChange,
  onBack,
  onClose,
}: {
  title: string;
  searchTitle: string;
  allLabel: string;
  options: FilterOption[];
  selected: string[];
  multiple?: boolean;
  onChange: (ids: string[]) => void;
  onBack: () => void;
  onClose: () => void;
}) {
  const desktop = useDesktop();
  const ref = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  useMobileBackLayer(true, onBack);
  // Phones start on Back, since focusing search would open the keyboard at once.
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>(desktop ? "input" : "button")?.focus();
  }, [desktop]);
  const index = useMemo(
    () =>
      categoryFilterIndex(
        options.map((option) => ({
          id: option.value,
          label: option.name ?? option.label,
          accessibleLabel: option.label,
          parentId: option.parentId,
          icon: <EntitySymbol emoji={option.emoji ?? ""} color={option.color} size={16} />,
        })),
      ),
    [options],
  );
  const view = categoryFilterView(index, noCounts, selected, query, false);
  const disclosure = useCategoryDisclosure(selected, index.ancestors);
  return (
    <div
      ref={ref}
      className="transaction-filter-picker category-filter-panel"
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        onBack();
      }}
    >
      <FilterDialogHeader title={title} onBack={onBack} onClose={onClose} />
      <div className="transaction-filter-picker-body">
        <CategoryFilterSearch title={searchTitle} query={query} onQuery={setQuery} />
        <CategoryFilterTree
          allLabel={allLabel}
          index={index}
          view={view}
          disclosure={disclosure}
          query={query}
          scrollClassName="slim-scrollbar"
          onSelect={(id) => {
            const next = toggleCategorySelection(selected, id);
            onChange(multiple ? next : next.slice(-1));
          }}
        />
      </div>
    </div>
  );
}
