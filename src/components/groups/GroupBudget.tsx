"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { BudgetSections } from "@/components/shared/budget-tracking/BudgetSections";
import { MonthlyBudgetCard } from "@/components/shared/budget-tracking/MonthlyBudgetCard";
import { useDesktop } from "@/hooks/useDesktop";
import { useFormatters } from "@/i18n/useFormatters";
import { buildGroupBudgetView, savedAllocations } from "@/lib/groups/budget-view";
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
  onManageCategories,
}: {
  data: GroupSnapshot;
  month: string;
  run: (op: GroupOperation) => Promise<unknown>;
  busy: boolean;
  /** Show this month's transactions for a category row. */
  onOpenCategory: (categoryId: string) => void;
  onManageCategories: () => void;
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
  // A save sends the whole month, so each one waits for the figures the last one left.
  const latest = useRef(data);
  useLayoutEffect(() => {
    latest.current = data;
  }, [data]);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const saveAmount = (id: string, cents: number) => {
    const turn = queue.current.then(async () => {
      const result = await run({
        type: "budget",
        month,
        poolCents: latest.current.budget.poolCents,
        allocations: { ...savedAllocations(latest.current), [id]: cents },
      });
      // Null means another change was still being saved, so this one was not sent.
      if (result === null) throw new Error(t("planSaveFailed"));
    });
    queue.current = turn.catch(() => {});
    return turn;
  };
  return (
    <>
      <div className="cozy-budget-layout grid items-start gap-3 lg:gap-[18px] xl:grid-cols-[320px_minmax(0,1fr)]">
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
            monthKey={month}
            ledger={data.group.id}
            groups={view.groups}
            hasBudget={view.hasBudget}
            onOpen={onOpenCategory}
            onManageCategories={data.group.archivedAt ? undefined : onManageCategories}
            onSetBudget={data.group.archivedAt ? undefined : (focusId) => setEditing({ focusId })}
            planning={
              data.group.archivedAt || !view.hasBudget
                ? undefined
                : {
                    limitCents: view.budgetCents,
                    allocatedCents: view.allocatedCents,
                    save: saveAmount,
                  }
            }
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
