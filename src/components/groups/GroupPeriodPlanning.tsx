"use client";

import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import { periodMonthKeys, type TrendPeriod } from "@/lib/reports";
import type { GroupSnapshot } from "@/lib/groups/dto";
import type { GroupOperation } from "@/lib/groups/validation";
import { GroupBudget } from "./GroupBudget";
import { GroupFeatures } from "./GroupFeatures";

/** Budgets edit a single month. Goals filter deadlines while showing current progress. */
export function GroupPeriodPlanning({
  data,
  month,
  period,
  tab,
  run,
  busy,
  mobile,
}: {
  data: GroupSnapshot;
  month: string;
  period: TrendPeriod;
  tab: "budget" | "goals" | "bills";
  run: (operation: GroupOperation) => Promise<unknown>;
  busy: boolean;
  mobile: boolean;
}) {
  const t = useTranslations("reportPeriod");
  const fmt = useFormatters();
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
  if (!mobile || tab === "bills")
    return <GroupFeatures data={data} month={month} tab={tab} run={run} />;

  const keys = periodMonthKeys(period, month);
  const scoped = {
    ...data,
    goals: data.goals?.filter(
      (goal) => !goal.targetDate || keys.includes(goal.targetDate.slice(0, 7)),
    ),
  };
  const range =
    keys.length === 1
      ? fmt.monthKey(month)
      : `${fmt.monthKey(keys[0])} – ${fmt.monthKey(keys[keys.length - 1])}`;
  return (
    <>
      <p className="text-xs text-muted">
        {range} · {t("goalsHint")}
      </p>
      <GroupFeatures data={scoped} month={month} tab={tab} run={run} />
    </>
  );
}
