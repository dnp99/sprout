"use client";

import { Check } from "lucide-react";
import { useId } from "react";
import { useTranslations } from "next-intl";
import { EntitySymbol } from "@/components/ui/EntitySymbol";
import { CATEGORY_SETS, defaultCategories, type CategorySet } from "@/lib/categories/category-set";

/** Simple or Detailed starter categories, explained by what each one contains. Shared by the
 *  first-run question (Personal) and the create-group form, so both describe them alike. */
export function CategorySetPicker({
  value,
  onChange,
  label,
  hideLabel = false,
  disabled = false,
}: {
  value: CategorySet;
  onChange: (set: CategorySet) => void;
  label: string;
  /** The page's own heading already asks the question. */
  hideLabel?: boolean;
  disabled?: boolean;
}) {
  const t = useTranslations("categorySet");
  const name = useId();
  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-2">
      <legend className={hideLabel ? "sr-only" : "text-[12px] font-semibold text-muted"}>
        {label}
      </legend>
      {CATEGORY_SETS.map((set) => {
        const roots = defaultCategories(set);
        const selected = value === set;
        return (
          <label
            key={set}
            className={`block cursor-pointer rounded-[14px] border p-4 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary ${
              selected ? "border-primary bg-primary-soft" : "border-edge bg-card"
            }`}
          >
            <span className="flex items-center justify-between gap-3">
              <span className="text-body font-semibold text-ink">{t(`${set}.name`)}</span>
              <input
                type="radio"
                name={name}
                value={set}
                checked={selected}
                onChange={() => onChange(set)}
                className="sr-only"
              />
              {selected ? (
                <Check
                  aria-hidden="true"
                  size={16}
                  strokeWidth={2}
                  className="m-0.5 shrink-0 text-primary"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="h-5 w-5 shrink-0 rounded-full border border-muted"
                />
              )}
            </span>
            <span className="mt-1 block text-label text-muted">
              {t(`${set}.body`, {
                count: roots.length,
                children: roots.reduce((sum, root) => sum + root.children.length, 0),
              })}
            </span>
            <span className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5 text-label text-ink">
              {set === "simple" ? (
                roots.map((root) => (
                  <span key={root.name} className="inline-flex items-center gap-1.5">
                    <EntitySymbol emoji={root.emoji} size={14} />
                    {root.name}
                  </span>
                ))
              ) : (
                <DetailedExample />
              )}
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}

/** One category opened up shows what the extra level is for better than 80 names would. */
function DetailedExample() {
  const t = useTranslations("categorySet");
  const example = defaultCategories("detailed").find((root) => root.name === "Groceries")!;
  return (
    <span className="grid gap-1.5">
      <span className="text-muted">{t("example")}</span>
      <span className="inline-flex items-center gap-1.5">
        <EntitySymbol emoji={example.emoji} size={14} />
        {example.name}
      </span>
      {example.children.map((child) => (
        <span key={child.name} className="inline-flex items-center gap-1.5 pl-5">
          <EntitySymbol emoji={child.emoji} size={14} />
          {child.name}
        </span>
      ))}
    </span>
  );
}
