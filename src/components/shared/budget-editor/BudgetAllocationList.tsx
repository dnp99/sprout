"use client";

import { ChevronRight } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { EntitySymbol } from "@/components/ui/EntitySymbol";
import { IconAction } from "@/components/ui/IconAction";
import { coveringParent } from "@/lib/budget-family";
import { buildBudgetTree, type BudgetTreeNode } from "@/lib/budget-plan/draft";
import { categoryLabel } from "@/lib/categories/labels";
import { formatMoney } from "@/lib/format";
import { useStore } from "@/state/store";
import { BudgetAmountInput } from "./BudgetAmountInput";

export interface BudgetListCategory {
  id: string;
  name: string;
  emoji: string;
  color: string;
  parentId?: string | null;
}

/** Category amounts grouped by parent, shared by Personal and Group budgets.
 *  Groups holding money start open and all-zero groups start collapsed. */
export function BudgetAllocationList<T extends BudgetListCategory>({
  categories,
  cents,
  text,
  onChange,
  disabled = false,
  onDelete,
  detail,
  focusId,
}: {
  categories: readonly T[];
  cents: Record<string, number>;
  text: (id: string) => string;
  onChange: (id: string, text: string) => void;
  disabled?: boolean;
  /** Present only while managing: shows a delete action on each row. */
  onDelete?: (category: T) => void;
  /** Optional second line under a category name (group spending). `covered` holds the
   *  subcategories this category's amount also pays for. */
  detail?: (category: T, covered: readonly T[]) => ReactNode;
  /** Open this category's group and start in its field. */
  focusId?: string | null;
}) {
  const t = useTranslations("budget");
  const locale = useStore((s) => s.locale);
  // Only explicit choices are stored; everything else follows the total, so an
  // amount copied from another month opens its group.
  const [toggled, setToggled] = useState<Record<string, boolean>>(() => {
    const target = categories.find((category) => category.id === focusId);
    return target ? { [target.parentId ?? target.id]: true } : {};
  });
  const idPrefix = useId();

  function row(category: T, root: T | null) {
    const funded = (cents[category.id] ?? 0) > 0;
    // Follows the draft, so typing or clearing an amount updates the family at once.
    const isParent = root === category;
    const covered = isParent
      ? categories.filter((child) => coveringParent(child, categories, cents) === category)
      : [];
    const coveredByParent = !!root && !!coveringParent(category, categories, cents);
    return (
      <div key={category.id} className="flex min-h-11 items-center gap-2.5 py-0.5 lg:min-h-10">
        <span className={funded ? "" : "opacity-60"}>
          <EntitySymbol emoji={category.emoji} size={root ? 16 : 18} />
        </span>
        <span
          className={`min-w-0 flex-1 break-words text-body leading-tight ${funded ? "font-semibold text-ink" : "font-medium text-muted"}`}
        >
          {category.name}
          {isParent && (
            <span className="block text-meta font-normal text-muted">{t("coversOthers")}</span>
          )}
          {detail && (
            <span className="block text-meta font-normal text-muted">
              {detail(category, covered)}
            </span>
          )}
        </span>
        <BudgetAmountInput
          value={text(category.id)}
          label={t("amountFor", { name: categoryLabel(categories, category) })}
          placeholder={coveredByParent ? t("covered") : undefined}
          disabled={disabled}
          initialFocus={category.id === focusId}
          onChange={(value) => {
            // Clearing the last amount must not fold the group under the cursor.
            if (root) setToggled((prev) => ({ ...prev, [root.id]: true }));
            onChange(category.id, value);
          }}
        />
        {onDelete && (
          <IconAction
            action="delete"
            label={t("deleteNamed", { name: categoryLabel(categories, category) })}
            disabled={disabled}
            onClick={() => onDelete(category)}
          />
        )}
      </div>
    );
  }

  function group({ root, children, totalCents }: BudgetTreeNode<T>) {
    if (!children.length) return row(root, null);
    const open = toggled[root.id] ?? totalCents > 0;
    const panel = `${idPrefix}-${root.id}`;
    return (
      <div key={root.id}>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panel}
          onClick={() => setToggled((prev) => ({ ...prev, [root.id]: !open }))}
          className={`flex min-h-11 w-full items-center gap-2.5 rounded-lg text-left text-body hover:bg-track focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary lg:min-h-10 ${totalCents > 0 ? "font-semibold text-ink" : "font-medium text-muted"}`}
        >
          <EntitySymbol emoji={root.emoji} />
          <span className="min-w-0 flex-1 break-words leading-tight">
            {root.name}
            <span className="ml-1.5 text-meta font-normal text-muted">
              {t("subcategoryCount", { count: children.length })}
            </span>
          </span>
          <span className="tabular-nums">
            {totalCents > 0 ? formatMoney(totalCents, { locale }) : "–"}
          </span>
          <ChevronRight
            size={16}
            strokeWidth={2}
            aria-hidden="true"
            className={`mr-1 flex-none text-muted transition-transform motion-reduce:transition-none ${open ? "rotate-90" : ""}`}
          />
        </button>
        {/* Kept in the DOM so aria-controls always resolves. */}
        <div id={panel} hidden={!open} className="ml-2 border-l border-edge pb-1.5 pl-4">
          {[root, ...children].map((category) => row(category, root))}
        </div>
      </div>
    );
  }

  return (
    <div className="divide-y divide-edge">
      {buildBudgetTree(categories, cents).map((node) => (
        <div key={node.root.id} className="py-0.5">
          {group(node)}
        </div>
      ))}
    </div>
  );
}
