"use client";

import { Copy } from "lucide-react";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { BudgetAllocationList } from "@/components/shared/budget-editor/BudgetAllocationList";
import { BudgetAmountInput } from "@/components/shared/budget-editor/BudgetAmountInput";
import { BudgetDialogShell } from "@/components/shared/budget-editor/BudgetDialogShell";
import { useFormatters } from "@/i18n/useFormatters";
import { allocation } from "@/lib/budget";
import { amountText, parseAmountDraft, resolveAmounts } from "@/lib/budget-plan/draft";
import { formatBudgetInput, formatMoney } from "@/lib/format";
import { savedAllocations } from "@/lib/groups/budget-view";
import type { GroupSnapshot } from "@/lib/groups/dto";
import type { GroupOperation } from "@/lib/groups/validation";
import { groupFetch } from "@/state/groups";
import { useStore } from "@/state/store";
import { buttonClass } from "./ui";

/** Edit one month's household plan. Drafts are month-specific, so a new plan
 *  never rewrites earlier budgets. */
export function GroupBudgetDialog({
  data,
  month,
  run,
  busy,
  onClose,
  focusId,
}: {
  data: GroupSnapshot;
  month: string;
  run: (op: GroupOperation) => Promise<unknown>;
  busy: boolean;
  onClose: () => void;
  /** Category to start at, from a row's "Set budget". */
  focusId?: string;
}) {
  const t = useTranslations("groups"),
    tBudget = useTranslations("budget"),
    fmt = useFormatters(),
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
  const saved = savedAllocations(data);
  const categories = data.categories.filter((c) => c.id in saved);
  const amounts = resolveAmounts(saved, allocations, locale);
  const poolCents = parseAmountDraft(pool, locale);
  const { over } = allocation(amounts.cents, poolCents ?? 0);
  const invalid = poolCents === null || amounts.invalid.length > 0;
  const problem = invalid ? tBudget("checkAmounts") : over ? tBudget("overBlocksSave") : null;
  const save = async () => {
    if (poolCents === null || problem) return;
    try {
      await run({ type: "budget", month, poolCents, allocations: amounts.cents });
      onClose();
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
  const dirty =
    invalid || poolCents !== data.budget.poolCents || Object.keys(amounts.changed).length > 0;
  return (
    <BudgetDialogShell
      title={tBudget("editBudget")}
      month={fmt.monthKey(month)}
      allocations={amounts.cents}
      limitCents={poolCents ?? 0}
      problem={problem}
      dirty={dirty}
      busy={busy}
      onSave={() => void save()}
      onClose={onClose}
    >
      <div className="flex flex-col gap-5">
        {error && (
          <p role="alert" className="text-label font-medium text-danger">
            {error}
          </p>
        )}
        <section>
          <div className="mb-1.5 flex items-center justify-between gap-3">
            <h3 className="text-label font-semibold text-muted">{t("monthlyPool")}</h3>
            <button
              type="button"
              disabled={busy}
              onClick={() => void copy()}
              className={buttonClass}
            >
              <Copy size={14} strokeWidth={2} aria-hidden="true" />
              {t("copyPrevious")}
            </button>
          </div>
          <BudgetAmountInput
            wide
            value={pool}
            label={t("monthlyPool")}
            onChange={setPool}
            disabled={busy}
          />
          <p className="mt-1.5 text-label text-muted">{t("budgetHint")}</p>
        </section>
        <section>
          <h3 className="mb-1.5 text-label font-semibold text-muted">{tBudget("expenses")}</h3>
          <BudgetAllocationList
            categories={categories}
            focusId={focusId}
            cents={amounts.cents}
            text={(id) => amountText(allocations, id, saved[id] ?? 0, locale)}
            onChange={(id, value) => setAllocations((prev) => ({ ...prev, [id]: value }))}
            disabled={busy}
            detail={(category, covered) => {
              // Spending the amount beside it pays for, as on the Budget page.
              const spentCents = [category, ...covered].reduce(
                (sum, c) => sum + (data.summary.categorySpending[c.id] ?? 0),
                0,
              );
              return `${formatMoney(spentCents, { locale })} ${t("spent")}`;
            }}
          />
        </section>
      </div>
    </BudgetDialogShell>
  );
}
