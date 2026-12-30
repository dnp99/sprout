"use client";

import { ChevronDown, Plus } from "lucide-react";
import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { buttonClass } from "@/components/groups/ui";
import { categoryLabel, type CategoryLabelNode } from "@/lib/categories/labels";
import { EntitySymbol } from "@/components/ui/EntitySymbol";

type CategoryIdentity = CategoryLabelNode & { emoji: string; color: string };

/** Settings → Categories in both ledgers: one row per category. The row itself edits, and the
 *  count beside it opens the subcategories. Without the handlers (an archived group) it only
 *  reads. Edit labels retain full paths so repeated child names remain accessible. */
export function CategorySettingsList({
  title,
  categories,
  onOrganize,
  onAdd,
  onEdit,
  disabled = false,
}: {
  title: string;
  categories: readonly CategoryIdentity[];
  onOrganize?: () => void;
  onAdd?: () => void;
  onEdit?: (id: string) => void;
  disabled?: boolean;
}) {
  const t = useTranslations("groups");
  const navigation = useTranslations("settingsNavigation");
  const budget = useTranslations("budget");
  const listId = useId();
  const [query, setQuery] = useState("");
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
  const normalized = query.trim().toLocaleLowerCase();
  const matches = (node: CategoryIdentity) =>
    categoryLabel(categories, node).toLocaleLowerCase().includes(normalized);
  const roots = categories.filter(
    (node) => !node.parentId || !categories.some((parent) => parent.id === node.parentId),
  );
  const toggle = (id: string) =>
    setOpened((previous) => {
      const next = new Set(previous);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  function identity(category: CategoryIdentity, child = false) {
    const className = `flex min-h-12 min-w-0 flex-1 items-center gap-3 px-2 py-1 text-left ${
      child ? "text-body text-muted" : "text-body font-semibold text-ink"
    }`;
    const content = (
      <>
        <EntitySymbol emoji={category.emoji} size={child ? 16 : 18} />
        <span className="min-w-0 flex-1 break-words">{category.name}</span>
      </>
    );
    if (!onEdit) return <div className={className}>{content}</div>;
    return (
      <button
        type="button"
        aria-label={t("editCategoryNamed", { name: categoryLabel(categories, category) })}
        disabled={disabled}
        onClick={() => onEdit(category.id)}
        className={`${className} rounded-[10px] hover:bg-track focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary disabled:opacity-50`}
      >
        {content}
      </button>
    );
  }

  const visibleRoots = roots.filter(
    (parent) =>
      !normalized ||
      matches(parent) ||
      categories.some((child) => child.parentId === parent.id && matches(child)),
  );
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold text-ink">{title}</h2>
        <div className="flex flex-wrap gap-2">
          {onOrganize && (
            <button
              type="button"
              aria-label={t("treeTitle")}
              className={buttonClass}
              disabled={disabled}
              onClick={onOrganize}
            >
              {navigation("organizeShort")}
            </button>
          )}
          {onAdd && (
            <button
              type="button"
              aria-label={t("addCategory")}
              className={buttonClass}
              disabled={disabled}
              onClick={onAdd}
            >
              <Plus size={16} strokeWidth={2} aria-hidden="true" />
              {navigation("addShort")}
            </button>
          )}
        </div>
      </div>
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        aria-label={navigation("searchCategories")}
        placeholder={navigation("searchCategories")}
        className="mb-2 mt-3 min-h-11 w-full rounded-[10px] border border-edge bg-card px-3 text-control text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
      />
      {!visibleRoots.length && (
        <p className="py-3 text-body text-muted">{navigation("noCategories")}</p>
      )}
      {/* The rows' own padding lets hover breathe while icons stay in line with the search. */}
      <div className="-mx-2 divide-y divide-edge">
        {visibleRoots.map((parent) => {
          const children = categories.filter(
            (node) =>
              node.parentId === parent.id && (!normalized || matches(parent) || matches(node)),
          );
          // A search shows what it found, whatever was opened before.
          const open = Boolean(normalized) || opened.has(parent.id);
          const childrenId = `${listId}-${parent.id}`;
          return (
            <div key={parent.id} role="group" aria-label={parent.name} className="py-0.5">
              <div className="flex items-center gap-1">
                {identity(parent)}
                {children.length > 0 && !normalized && (
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={open ? childrenId : undefined}
                    onClick={() => toggle(parent.id)}
                    className="flex min-h-12 min-w-14 shrink-0 items-center justify-end gap-1.5 rounded-[10px] px-2 text-label tabular-nums text-muted hover:bg-track hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                  >
                    <span className="sr-only">
                      {budget("subcategoriesOf", { name: parent.name })}{" "}
                    </span>
                    {children.length}
                    <ChevronDown
                      size={16}
                      strokeWidth={2}
                      aria-hidden="true"
                      className={`transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
                    />
                  </button>
                )}
              </div>
              {open && children.length > 0 && (
                <div id={childrenId} data-subcategories className="pb-1 pl-[30px]">
                  {children.map((child) => (
                    <div key={child.id} className="flex">
                      {identity(child, true)}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
