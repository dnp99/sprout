"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { BudgetSections } from "@/components/shared/budget-tracking/BudgetSections";
import { MonthlyBudgetCard } from "@/components/shared/budget-tracking/MonthlyBudgetCard";
import { useDesktop } from "@/hooks/useDesktop";
import { useFormatters } from "@/i18n/useFormatters";
import { buildGroupBudgetView } from "@/lib/groups/budget-view";
import type { GroupSnapshot } from "@/lib/groups/dto";
import type { GroupOperation } from "@/lib/groups/validation";
import { GroupBudgetDialog } from "./GroupBudgetDialog";

/** The group Budget page tracks one month like Personal's; editing opens in a
 *  dialog. Archived groups stay readable without the edit action. */
export function GroupBudget({
  data,
  month,
  run,
  busy,
  onOpenCategory,
}: {
  data: GroupSnapshot;
  month: string;
  run: (op: GroupOperation) => Promise<unknown>;
  busy: boolean;
  /** Show this month's transactions for a category row. */
  onOpenCategory: (categoryId: string) => void;
}) {
  const t = useTranslations("budget");
  const groups = useTranslations("groups");
  const fmt = useFormatters();
  const compact = !useDesktop();
  // The id is the category to start at, when opened from a row.
  const [editing, setEditing] = useState<{ focusId?: string } | null>(null);
  const view = useMemo(
    () =>
      buildGroupBudgetView(data, {
        general: (name) => t("generalAmount", { name }),
        other: t("otherCategories"),
        uncategorized: groups("uncategorized"),
      }),
    [data, t, groups],
  );
  return (
    <>
      <div className="cozy-budget-layout grid items-start gap-3 lg:grid-cols-[320px_1fr] lg:gap-[18px]">
        <MonthlyBudgetCard
          compact={compact}
          view={view}
          hasBudget={view.hasBudget}
          monthLabel={fmt.monthKey(month)}
          onEdit={data.group.archivedAt ? undefined : () => setEditing({})}
        />
        <div className="min-w-0">
          <BudgetSections
            compact={compact}
            groups={view.groups}
            hasBudget={view.hasBudget}
            onOpen={onOpenCategory}
            onSetBudget={data.group.archivedAt ? undefined : (focusId) => setEditing({ focusId })}
          />
        </div>
      </div>
      {editing && (
        <GroupBudgetDialog
          data={data}
          month={month}
          run={run}
          busy={busy}
          focusId={editing.focusId}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
