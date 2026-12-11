"use client";

import { Select } from "@/components/ui/Select";
import { Toggle } from "@/components/ui/controls";
import { ReimbursementInfo } from "./ReimbursementInfo";
import {
  TransactionEntryFields,
  TransactionField,
  transactionInputClass,
} from "./TransactionEntryForm";
import { occurredAtInputValue } from "@/lib/transactions/occurredAt";
import { frequentCategoryIds, recentMerchantNames } from "@/lib/transactions/suggestions";
import type { AddMode, Frequency } from "@/lib/types";
import { useStore } from "@/state/store";
import { useShallow } from "zustand/react/shallow";
import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { AddIncomeSourceField } from "./AddIncomeSourceField";

const MODES: AddMode[] = ["expense", "income", "reimbursement"];
const FREQUENCIES: Frequency[] = ["Weekly", "Monthly", "Yearly"];

/** Personal adapter: only account-specific choices live here. Common entry
 * fields and keypad are rendered by the same component as Group records. */
export function AddForm({ onSourceBusyChange }: { onSourceBusyChange?: (busy: boolean) => void }) {
  const t = useTranslations("addFlow");
  const entry = useTranslations("transactionEntry");
  const state = useStore(
    useShallow((s) => ({
      categories: s.categories,
      transactions: s.transactions,
      businesses: s.businesses,
      incomeSources: s.incomeSources,
      saveIncomeSource: s.saveIncomeSource,
      busy: s.addSubmitting,
      mode: s.addMode,
      cents: s.addAmountCents,
      merchant: s.addMerchant,
      date: s.addOccurredAt,
      categoryId: s.addCategoryId,
      note: s.addNote,
      incomeSourceId: s.addIncomeSourceId,
      businessId: s.addBusinessId,
      recurring: s.addRecurring,
      frequency: s.addFrequency,
      set: s.set,
      pressKey: s.pressKey,
    })),
  );
  // Expense/reimbursement quick-picks: the categories used most and merchants
  // entered most recently. Income categorizes by source, so it has no chips.
  const frequentCategories = useMemo(() => {
    if (state.mode === "income") return undefined;
    const byId = new Map(state.categories.map((category) => [category.id, category]));
    return frequentCategoryIds(state.transactions)
      .map((categoryId) => byId.get(categoryId))
      .filter((category): category is NonNullable<typeof category> => category !== undefined)
      .map((category) => ({
        id: category.id,
        name: category.name,
        emoji: category.emoji,
        parentId: category.parentId,
      }));
  }, [state.mode, state.categories, state.transactions]);
  const recentMerchants = useMemo(
    () =>
      recentMerchantNames(
        state.transactions.map((transaction) => ({
          merchant: transaction.merchant,
          date: transaction.occurredAt,
        })),
        8,
      ),
    [state.transactions],
  );
  return (
    <TransactionEntryFields
      extrasInDetails
      frequentCategories={frequentCategories}
      recentMerchants={recentMerchants}
      amountCents={state.cents}
      income={state.mode === "income"}
      onAmountKey={state.pressKey}
      onAmountChange={(addAmountCents) => state.set({ addAmountCents })}
      merchant={state.merchant}
      merchantRequired
      onMerchantChange={(addMerchant) => state.set({ addMerchant })}
      date={state.date || occurredAtInputValue(new Date())}
      onDateChange={(addOccurredAt) => state.set({ addOccurredAt })}
      categoryId={state.mode === "income" ? state.incomeSourceId : state.categoryId}
      categories={state.mode === "income" ? state.incomeSources : state.categories}
      onCategoryChange={(id) =>
        state.set(state.mode === "income" ? { addIncomeSourceId: id } : { addCategoryId: id })
      }
      categoryRequired={state.mode !== "income"}
      categoryFieldLabel={state.mode === "income" ? t("incomeSource") : undefined}
      categoryPlaceholder={state.mode === "income" ? t("unassignedIncome") : undefined}
      afterCategory={
        state.mode === "income" && (
          <AddIncomeSourceField
            disabled={state.busy}
            onCreate={async (name) => {
              onSourceBusyChange?.(true);
              try {
                const id = await state.saveIncomeSource({
                  name,
                  emoji: "💰",
                  expectedMonthlyCents: 0,
                });
                state.set({ addIncomeSourceId: id });
              } finally {
                onSourceBusyChange?.(false);
              }
            }}
          />
        )
      }
      note={state.note}
      onNoteChange={(addNote) => state.set({ addNote })}
      mode={state.mode}
      modeOptions={MODES.map((value) => ({ value, label: t(value) }))}
      onModeChange={(value) => state.set({ addMode: value as AddMode })}
      notice={state.mode === "reimbursement" ? <ReimbursementInfo /> : undefined}
      afterFields={
        <>
          <div className="flex min-h-11 items-center justify-between rounded-[10px] border border-edge bg-track px-3">
            <span className="text-sm font-semibold text-ink">{entry("recurring")}</span>
            <Toggle
              label={entry("recurring")}
              on={state.recurring}
              onClick={() => state.set({ addRecurring: !state.recurring })}
            />
          </div>
          {state.recurring && (
            <div className="flex gap-2">
              {FREQUENCIES.map((frequency) => (
                <button
                  key={frequency}
                  type="button"
                  aria-pressed={state.frequency === frequency}
                  onClick={() => state.set({ addFrequency: frequency })}
                  className={`min-h-11 flex-1 rounded-[10px] text-xs font-semibold ${state.frequency === frequency ? "bg-primary text-onprimary" : "bg-track text-muted"}`}
                >
                  {t(frequency.toLowerCase())}
                </button>
              ))}
            </div>
          )}
        </>
      }
    >
      <TransactionField label={t("business")}>
        <Select
          aria-label={t("business")}
          value={state.businessId}
          onChange={(event) => state.set({ addBusinessId: event.target.value })}
          className={transactionInputClass}
        >
          <option value="">{t("noBusiness")}</option>
          {state.businesses.map((business) => (
            <option data-icon={business.emoji} key={business.id} value={business.id}>
              {business.name}
            </option>
          ))}
        </Select>
      </TransactionField>
    </TransactionEntryFields>
  );
}
