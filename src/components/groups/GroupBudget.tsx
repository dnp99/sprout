"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useStore } from "@/state/store";
import { amountText, parseAmountDraft, resolveAmounts } from "@/lib/budget-plan/draft";
import { allocation } from "@/lib/budget";
import { formatBudgetInput, formatMoney } from "@/lib/format";
import type { GroupSnapshot } from "@/lib/groups/dto";
import type { GroupOperation } from "@/lib/groups/validation";
import { groupFetch } from "@/state/groups";
import { BudgetAllocationList } from "@/components/shared/budget-editor/BudgetAllocationList";
import { BudgetAmountInput } from "@/components/shared/budget-editor/BudgetAmountInput";
import { BudgetPlanSummary } from "@/components/shared/budget-editor/BudgetPlanSummary";
import { Panel, buttonClass, primaryClass } from "./ui";
import { GroupPlanningSummary } from "./GroupPlanningSummary";

/** Month-specific drafts keep a new household plan from rewriting earlier budgets. */
export function GroupBudget({
  data,
  month,
  run,
  busy,
}: {
  data: GroupSnapshot;
  month: string;
  run: (op: GroupOperation) => Promise<unknown>;
  busy: boolean;
}) {
  const t = useTranslations("groups"),
    tBudget = useTranslations("budget"),
    locale = useStore((s) => s.locale),
    [pool, setPool] = useState(formatBudgetInput(data.budget.poolCents, locale)),
    [allocations, setAllocations] = useState<Record<string, string>>(() =>
      Object.fromEntries(
        Object.entries(data.budget.allocations).map(([id, n]) => [
          id,
          formatBudgetInput(n, locale),
        ]),
      ),
    ),
    [error, setError] = useState("");
  const editable = !data.group.archivedAt;
  // An archived category still counts while this month has money in it.
  const categories = data.categories.filter((c) => !c.archived || data.budget.allocations[c.id]);
  const saved = Object.fromEntries(
    categories.map((c) => [c.id, data.budget.allocations[c.id] ?? 0]),
  );
  const amounts = resolveAmounts(saved, allocations, locale);
  const poolCents = parseAmountDraft(pool, locale);
  const { over } = allocation(amounts.cents, poolCents ?? 0);
  const invalid = poolCents === null || amounts.invalid.length > 0;
  const problem = invalid ? tBudget("checkAmounts") : over ? tBudget("overBlocksSave") : null;
  const save = async () => {
    if (!editable || poolCents === null || problem) return;
    try {
      await run({ type: "budget", month, poolCents, allocations: amounts.cents });
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : t("failed"));
    }
  };
  const copy = async () => {
    try {
      const [year, m] = month.split("-").map(Number);
      const d = new Date(Date.UTC(year, m - 2, 1));
      const previous = d.toISOString().slice(0, 7);
      const source = await groupFetch<GroupSnapshot>(
        `/api/groups/${data.group.id}?month=${previous}`,
      );
      setPool(formatBudgetInput(source.budget.poolCents, locale));
      // Every row is replaced, so a category the previous month left empty clears.
      setAllocations(
        Object.fromEntries(
          categories.map((c) => [
            c.id,
            formatBudgetInput(source.budget.allocations[c.id] ?? 0, locale),
          ]),
        ),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : t("failed"));
    }
  };
  return (
    <div className="group-planning-report">
      <GroupPlanningSummary data={data} section="budget" />
      <Panel className="mobile-report-panel">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
          className="space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[11.5px] font-medium text-muted lg:text-base lg:font-bold lg:text-ink">
              {t("budget")} · {month}
            </h2>
            {editable && (
              <button type="button" onClick={() => void copy()} className={buttonClass}>
                {t("copyPrevious")}
              </button>
            )}
          </div>
          <p className="text-xs text-muted">{t("budgetHint")}</p>
          <div className="space-y-4">
            <div>
              <p className="mb-1.5 text-label font-semibold text-muted">{t("monthlyPool")}</p>
              <BudgetAmountInput
                wide
                value={pool}
                label={t("monthlyPool")}
                onChange={setPool}
                disabled={!editable || busy}
              />
            </div>
            <BudgetAllocationList
              categories={categories}
              cents={amounts.cents}
              text={(id) => amountText(allocations, id, saved[id] ?? 0, locale)}
              onChange={(id, value) => setAllocations((prev) => ({ ...prev, [id]: value }))}
              disabled={!editable || busy}
              detail={(c) =>
                `${formatMoney(data.summary.categorySpending[c.id] ?? 0, { locale })} ${t("spent")}`
              }
            />
          </div>
          {/* The page scrolls here, not a dialog, so the bar sticks to it. The
              phone scroller's own padding already clears the tab bar. */}
          <div className="budget-plan-bar sticky bottom-0 z-10 -mx-2 space-y-3 rounded-[14px] border bg-card p-3 lg:-mx-5 lg:-mb-5 lg:px-5">
            <BudgetPlanSummary allocations={amounts.cents} limitCents={poolCents ?? 0} />
            {(error || (editable && problem)) && (
              <p role="alert" className="text-label font-medium text-danger">
                {error || problem}
              </p>
            )}
            {editable && (
              <button disabled={busy || problem !== null} className={`${primaryClass} w-full`}>
                {t("save")}
              </button>
            )}
          </div>
        </form>
      </Panel>
    </div>
  );
}
