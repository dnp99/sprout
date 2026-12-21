"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { organizeSections } from "@/lib/budget-organize";
import { cozyBudgetSurface } from "@/lib/appearance/workspace";
import type { BudgetGroup } from "@/lib/budget-view";
import { BudgetSection, UnusedToggle, type BudgetRowActions } from "./BudgetSection";

/** The Budget page's category list, shared by Personal and Group. `compact` is
 *  the phone density. Sections with nothing in use fold away together. */
export function BudgetSections({
  groups,
  compact = false,
  hasBudget = true,
  ...actions
}: BudgetRowActions & {
  groups: BudgetGroup[];
  compact?: boolean;
  /** False shows spending only: "over" means nothing before a budget exists. */
  hasBudget?: boolean;
}) {
  const t = useTranslations("budget");
  const [showUnused, setShowUnused] = useState(false);
  const { used, unused } = organizeSections(groups);
  const unusedCount = unused.reduce((sum, group) => sum + group.rowCount, 0);
  return (
    <div className={`flex flex-col ${compact ? "gap-2.5" : "gap-3"}`}>
      {[...used, ...(showUnused ? unused : [])].map((group) => (
        <BudgetSection
          key={group.id}
          group={group}
          surface={cozyBudgetSurface(groups, group.id)}
          compact={compact}
          hasBudget={hasBudget}
          {...actions}
        />
      ))}
      {unused.length > 0 && (
        <UnusedToggle open={showUnused} onToggle={() => setShowUnused((value) => !value)}>
          {showUnused ? t("hideUnused") : t("showUnused", { count: unusedCount })}
        </UnusedToggle>
      )}
    </div>
  );
}
