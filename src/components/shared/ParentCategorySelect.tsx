"use client";

import { useTranslations } from "next-intl";
import { Select } from "@/components/ui/Select";

/** Where a new category goes: on its own, or under a top-level one. Categories nest
 *  one level, so subcategories are not offered. */
export function ParentCategorySelect({
  categories,
  value,
  onChange,
  disabled,
}: {
  categories: { id: string; name: string; emoji: string; parentId?: string | null }[];
  value: string;
  onChange: (id: string) => void;
  disabled?: boolean;
}) {
  const t = useTranslations("groups");
  return (
    <div className="grid min-w-0 gap-1.5">
      <span className="text-[12px] font-semibold text-muted">{t("parentCategory")}</span>
      <Select
        aria-label={t("parentCategory")}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-11 w-full rounded-[10px] border border-edge bg-card px-3 py-2 text-control text-ink outline-none transition focus:border-primary"
      >
        <option value="">{t("topLevelCategory")}</option>
        {categories
          .filter((category) => !category.parentId)
          .map((category) => (
            <option key={category.id} value={category.id} data-icon={category.emoji}>
              {category.name}
            </option>
          ))}
      </Select>
    </div>
  );
}
