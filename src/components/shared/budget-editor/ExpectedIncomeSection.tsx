"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { EntitySymbol } from "@/components/ui/EntitySymbol";
import { IconAction } from "@/components/ui/IconAction";
import { formatMoney } from "@/lib/format";
import type { IncomeSource } from "@/lib/types";
import { useStore } from "@/state/store";
import { BudgetAmountInput } from "./BudgetAmountInput";
import { BudgetSectionHeading } from "./BudgetSectionHeading";
import type { BudgetPlanDraft } from "./useBudgetPlanDraft";

/** Expected income per source, with new sources typed in place until Save. */
export function ExpectedIncomeSection({
  draft,
  disabled,
  onDelete,
}: {
  draft: BudgetPlanDraft;
  disabled: boolean;
  onDelete: (source: IncomeSource) => void;
}) {
  const t = useTranslations("budget");
  const sources = useStore((s) => s.incomeSources);
  const locale = useStore((s) => s.locale);
  const [managing, setManaging] = useState(false);
  return (
    <section>
      <BudgetSectionHeading
        title={t("expectedIncome")}
        managing={managing}
        onManage={sources.length ? () => setManaging((value) => !value) : undefined}
        addLabel={t("addSource")}
        onAdd={draft.addIncome}
        disabled={disabled}
      />
      <div className="divide-y divide-edge">
        {sources.map((source) => (
          <div key={source.id} className="flex min-h-11 items-center gap-2.5 py-1">
            <EntitySymbol emoji={source.emoji} />
            <span className="min-w-0 flex-1 break-words text-body font-semibold leading-tight text-ink">
              {source.name}
            </span>
            <BudgetAmountInput
              value={draft.incomeText(source.id)}
              label={t("amountFor", { name: source.name })}
              disabled={disabled}
              onChange={(text) => draft.setIncome(source.id, text)}
            />
            {managing && (
              <IconAction
                action="delete"
                label={t("deleteNamed", { name: source.name })}
                disabled={disabled}
                onClick={() => onDelete(source)}
              />
            )}
          </div>
        ))}
        {draft.newIncome.map((row) => (
          <div key={row.key} className="flex min-h-11 items-center gap-2.5 py-1">
            <input
              autoFocus
              value={row.name}
              maxLength={60}
              disabled={disabled}
              aria-label={t("sourceName")}
              placeholder={t("name")}
              onChange={(event) => draft.editNewIncome(row.key, { name: event.target.value })}
              className="h-11 min-w-0 flex-1 budget-amount-field rounded-[10px] border bg-card px-3 text-ink outline-none placeholder:text-muted lg:h-9"
            />
            <BudgetAmountInput
              value={row.amount}
              label={t("amountFor", { name: row.name || t("sourceName") })}
              disabled={disabled}
              onChange={(amount) => draft.editNewIncome(row.key, { amount })}
            />
            <IconAction
              action="delete"
              confirm
              label={t("deleteNamed", { name: row.name || t("sourceName") })}
              disabled={disabled}
              onClick={() => draft.removeNewIncome(row.key)}
            />
          </div>
        ))}
      </div>
      <p className="mt-1.5 text-label font-medium text-green">
        {t("totalExpectedIncome", { amount: formatMoney(draft.incomeCents, { locale }) })}
      </p>
    </section>
  );
}
