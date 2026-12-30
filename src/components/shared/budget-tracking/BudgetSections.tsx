"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { organizeSections, startsOpen } from "@/lib/budget-organize";
import type { BudgetGroup } from "@/lib/budget-view";
import { BudgetColumnHeadings } from "./BudgetColumns";
import { useOpenSections } from "./useOpenSections";
import { BudgetSection, UnusedToggle, type BudgetRowActions } from "./BudgetSection";

/** The Budget page's category list, shared by Personal and Group. `compact` is
 *  the phone density. Sections with nothing in use fold away together. */
export function BudgetSections({
  groups,
  compact = false,
  hasBudget = true,
  monthKey,
  ledger,
  onOpen,
  onManageCategories,
  ...actions
}: BudgetRowActions & {
  groups: BudgetGroup[];
  compact?: boolean;
  /** False shows spending only: "over" means nothing before a budget exists. */
  hasBudget?: boolean;
  /** Another month has its own amounts, so its own order; what is open stays open. */
  monthKey?: string;
  /** Where rows lead to another page: names the ledger whose open sections Back restores. */
  ledger?: string;
  /** Phones: opens Settings → Categories. Omit when read-only. */
  onManageCategories?: () => void;
}) {
  const t = useTranslations("budget");
  const [showUnused, setShowUnused] = useState(false);
  const sections = useOpenSections(ledger);
  const { used, unused } = organizeSections(groups);
  const unusedCount = unused.reduce((sum, group) => sum + group.rowCount, 0);
  return (
    <div className={`flex flex-col ${compact ? "gap-4" : "gap-5"}`}>
      {/* A row here opens its spending, so say where the category itself is changed. */}
      {compact && onManageCategories && (
        <p className="px-3.5 text-label text-muted">
          {t.rich("manageCategories", {
            link: (label) => (
              <button
                type="button"
                onClick={() => {
                  sections.leave();
                  onManageCategories();
                }}
                className="font-semibold text-primary-dark underline underline-offset-2 hover:text-ink"
              >
                {label}
              </button>
            ),
          })}
        </p>
      )}
      {!compact && <BudgetColumnHeadings pencil={!!actions.onEdit} />}
      {[...used, ...(showUnused ? unused : [])].map((group) => (
        <BudgetSection
          key={`${monthKey}:${group.id}`}
          group={group}
          open={!!group.whole || sections.isOpen(group.id, startsOpen(group, groups))}
          onToggle={(open) => sections.setOpen(group.id, open)}
          familyOpen={(id) => sections.isOpen(`family:${id}`, false)}
          onToggleFamily={(id, open) => sections.setOpen(`family:${id}`, open)}
          onOpen={(...row) => {
            sections.leave();
            onOpen(...row);
          }}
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
