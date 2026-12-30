"use client";

import type { GroupSnapshot } from "@/lib/groups/dto";
import type { GroupOperation } from "@/lib/groups/validation";
import { GroupBudget } from "./GroupBudget";
import { GroupFeatures } from "./GroupFeatures";

/** Only Budget edits are scoped to an individual month. */
export function GroupPeriodPlanning({
  data,
  month,
  tab,
  run,
  busy,
  onOpenCategory,
  onManageCategories,
}: {
  data: GroupSnapshot;
  month: string;
  tab: "budget" | "goals" | "bills";
  run: (operation: GroupOperation) => Promise<unknown>;
  busy: boolean;
  onOpenCategory: (categoryId: string) => void;
  onManageCategories: () => void;
}) {
  if (tab === "budget")
    return (
      <GroupBudget
        data={data}
        month={month}
        run={run}
        busy={busy}
        onOpenCategory={onOpenCategory}
        onManageCategories={onManageCategories}
      />
    );
  return <GroupFeatures data={data} month={month} tab={tab} run={run} />;
}
