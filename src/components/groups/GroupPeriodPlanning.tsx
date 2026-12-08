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
}: {
  data: GroupSnapshot;
  month: string;
  tab: "budget" | "goals" | "bills";
  run: (operation: GroupOperation) => Promise<unknown>;
  busy: boolean;
}) {
  if (tab === "budget")
    return (
      <GroupBudget
        key={`${month}:${JSON.stringify(data.budget)}`}
        data={data}
        month={month}
        run={run}
        busy={busy}
      />
    );
  return <GroupFeatures data={data} month={month} tab={tab} run={run} />;
}
