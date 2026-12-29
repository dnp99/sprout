"use client";
import { ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";

export interface FamilyDisclosure {
  open: boolean;
  onToggle: () => void;
  /** Subcategories over budget, told on the heading while they are hidden. */
  overCount: number;
}

/** Shows or hides a parent's subcategories. The rest of its row still opens the parent. */
export function FamilyToggle({
  name,
  open,
  onToggle,
  className,
}: Pick<FamilyDisclosure, "open" | "onToggle"> & { name: string; className: string }) {
  const t = useTranslations("budget");
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-label={t("subcategoriesOf", { name })}
      onClick={onToggle}
      className={`budget-family-toggle z-10 flex h-11 w-11 flex-none items-center justify-center rounded-[8px] text-muted hover:text-ink ${className}`}
    >
      <ChevronRight
        size={15}
        strokeWidth={2.2}
        aria-hidden="true"
        className={open ? "rotate-90" : ""}
      />
    </button>
  );
}

/** "2 over budget" beside a closed family's own figures. */
export function HiddenOver({ family }: { family?: FamilyDisclosure }) {
  const t = useTranslations("budget");
  if (!family || family.open || !family.overCount) return null;
  return (
    <span className="font-semibold budget-over">
      {t("overBudgetCount", { count: family.overCount })}
    </span>
  );
}
