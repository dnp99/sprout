"use client";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { Check, Search, SlidersHorizontal, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { CategoryBranchTrigger } from "../CategoryBranchTrigger";
import type { categoryFilterIndex, categoryFilterView } from "./model";
import type { useCategoryDisclosure } from "./useCategoryDisclosure";

export type FilterItem = {
  id: string;
  label: string;
  icon: ReactNode;
  parentId?: string | null;
  accessibleLabel?: string;
};

export function CategoryFilterSearch({
  title,
  query,
  onQuery,
}: {
  title: string;
  query: string;
  onQuery: (query: string) => void;
}) {
  const t = useTranslations("transactionFilterRail");
  return (
    <label className="category-filter-search">
      <Search size={15} aria-hidden="true" />
      <input
        type="search"
        value={query}
        onChange={(e) => onQuery(e.target.value)}
        aria-label={t("search", { name: title })}
        placeholder={t("search", { name: title.toLocaleLowerCase() })}
      />
      {query && (
        <button type="button" onClick={() => onQuery("")} aria-label={t("clear")}>
          <X size={14} />
        </button>
      )}
    </label>
  );
}

/** "All" plus the nested category list, shared by the Categories panel and the
 * Filters dialog. Omit `counts` where the caller has none to show. */
export function CategoryFilterTree({
  allLabel,
  index,
  view,
  disclosure,
  activeId = "",
  totalCount,
  counts,
  query,
  onSelect,
  hideEmpty = false,
  scrollClassName = "no-scrollbar",
}: {
  allLabel: string;
  index: ReturnType<typeof categoryFilterIndex<FilterItem>>;
  view: ReturnType<typeof categoryFilterView>;
  disclosure: ReturnType<typeof useCategoryDisclosure>;
  activeId?: string;
  totalCount?: number;
  counts?: ReadonlyMap<string, number>;
  query: string;
  onSelect: (id: string) => void;
  hideEmpty?: boolean;
  scrollClassName?: string;
}) {
  const t = useTranslations("transactionFilterRail"),
    picker = useTranslations("categoryPicker");
  const id = useId(),
    tree = useRef<HTMLDivElement>(null);
  // Scroll only this tree, once per external selection/reopen. Unrelated counts,
  // month loads and manual disclosure changes never move the surrounding page.
  const selectionPath = [...view.selected]
    .map((id) => id + index.ancestors(id).join("/") + String(index.byId.has(id)))
    .join("|");
  useEffect(() => {
    const container = tree.current;
    const row = container?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!container || !row || !row.getClientRects().length) return;
    const bounds = container.getBoundingClientRect(),
      target = row.getBoundingClientRect();
    if (target.top < bounds.top) container.scrollTop += target.top - bounds.top;
    else if (target.bottom > bounds.bottom) container.scrollTop += target.bottom - bounds.bottom;
  }, [activeId, selectionPath]);
  const option = (item: FilterItem, child = false, parentOnly = false) => (
    <FilterOption
      label={parentOnly ? picker("selectParent", { name: item.label }) : item.label}
      accessibleLabel={
        parentOnly ? picker("selectParent", { name: index.path(item) }) : index.path(item)
      }
      icon={child ? undefined : item.icon}
      count={counts && (counts.get(item.id) ?? 0)}
      selected={view.selected.has(item.id)}
      onSelect={() => onSelect(item.id)}
      child={child}
    />
  );
  function branch(item: FilterItem, depth = 0): ReactNode {
    if (!view.visible.has(item.id) || depth > index.byId.size) return null;
    const children = index.children.get(item.id) ?? [];
    const expanded =
      view.searchReveal.has(item.id) ||
      (!disclosure.collapsed.has(item.id) &&
        (disclosure.expanded.has(item.id) ||
          view.selectedAncestors.has(item.id) ||
          view.selected.has(item.id)));
    const controls = `${id}-${item.id}`;
    return (
      <li key={item.id}>
        {children.length ? (
          <CategoryBranchTrigger
            label={item.label}
            accessibleLabel={index.path(item)}
            icon={item.icon}
            count={counts && (view.aggregate.get(item.id) ?? 0)}
            expanded={expanded}
            activeDescendant={
              !expanded && (view.selectedAncestors.has(item.id) || view.selected.has(item.id))
                ? t("activeInside")
                : undefined
            }
            controls={controls}
            onToggle={() => disclosure.toggle(item.id, expanded)}
          />
        ) : (
          option(item, depth > 0)
        )}
        {children.length > 0 && (
          <ul id={controls} hidden={!expanded} className="category-filter-children">
            {(!hideEmpty ||
              query.trim() ||
              (counts?.get(item.id) ?? 0) > 0 ||
              view.selected.has(item.id)) && <li>{option(item, true, true)}</li>}
            {children.map((child) => branch(child, depth + 1))}
          </ul>
        )}
      </li>
    );
  }
  return (
    <>
      <div className="category-filter-primary">
        <FilterOption
          label={allLabel}
          icon={<SlidersHorizontal size={16} />}
          count={totalCount}
          selected={!view.selected.size}
          onSelect={() => onSelect("all")}
        />
      </div>
      <div ref={tree} className={`category-filter-tree ${scrollClassName}`}>
        <ul>{index.roots.map((item) => branch(item))}</ul>
        {!view.visible.size && (
          <p role="status" className="px-2 py-4 text-meta text-muted">
            {t("empty")}
          </p>
        )}
      </div>
    </>
  );
}

function FilterOption({
  label,
  accessibleLabel,
  icon,
  count,
  selected,
  onSelect,
  child = false,
}: {
  label: string;
  accessibleLabel?: string;
  icon?: ReactNode;
  count?: number;
  selected: boolean;
  onSelect: () => void;
  child?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={accessibleLabel ?? label}
      title={accessibleLabel ?? label}
      aria-pressed={selected}
      onClick={onSelect}
      className={`category-filter-option ${child ? "is-child" : ""}`}
    >
      {icon && <span className="category-filter-symbol">{icon}</span>}
      <span className="category-filter-label">{label}</span>
      {count !== undefined && (
        <span className={`category-filter-count ${count ? "has-count" : ""}`}>{count}</span>
      )}
      {selected && <Check size={14} className="shrink-0" aria-hidden="true" />}
    </button>
  );
}
