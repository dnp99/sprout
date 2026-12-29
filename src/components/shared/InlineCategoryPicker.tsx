"use client";

import { Select } from "@/components/ui/Select";

import { useState } from "react";
import { EntitySymbol } from "@/components/ui/EntitySymbol";
import { usePersonalCategoryMenu } from "@/hooks/useCategoryMenu";
import { CategoryMenuButton } from "./CategoryMenuButton";
import { useToast } from "@/components/ui/Toast";
import type { Transaction } from "@/lib/types";
import { useStore } from "@/state/store";
import { useShallow } from "zustand/react/shallow";
import { useTranslations } from "next-intl";

/** A compact category menu or income-source dropdown for a single transaction, used
 *  inline in the web Transactions table so the row remains editable without
 *  opening the full editor. */
export function InlineCategoryPicker({
  txn,
  disabled = false,
}: {
  txn: Transaction;
  disabled?: boolean;
}) {
  const t = useTranslations("addFlow");
  const tTxns = useTranslations("txns");
  const { showToast } = useToast();
  const { categories, incomeSources, setTransactionCategory, updateTransaction } = useStore(
    useShallow((s) => ({
      categories: s.categories,
      incomeSources: s.incomeSources,
      setTransactionCategory: s.setTransactionCategory,
      updateTransaction: s.updateTransaction,
    })),
  );
  const categoryMenu = usePersonalCategoryMenu();
  const [busy, setBusy] = useState(false);

  if (txn.isIncome) {
    return (
      <InlineSelect
        value={txn.incomeSourceId ?? ""}
        disabled={busy || disabled}
        ariaLabel={t("incomeSource")}
        onChange={async (value) => {
          setBusy(true);
          try {
            await updateTransaction(txn.id, {
              merchant: txn.merchant,
              amountCents: txn.amountCents,
              categoryId: txn.categoryId,
              incomeSourceId: value || null,
              kind: txn.kind ?? "income",
              note: txn.note ?? null,
              excludeFromBudget: Boolean(txn.excludeFromBudget),
            });
            const source = incomeSources.find((item) => item.id === value);
            showToast(
              tTxns("bulkSourceChanged", {
                count: 1,
                source: source?.name ?? tTxns("unassignedIncome"),
              }),
            );
          } catch {
            showToast(tTxns("transactionUpdateFailed"), "error");
          } finally {
            setBusy(false);
          }
        }}
      >
        <option value="">{tTxns("unassignedIncome")}</option>
        {incomeSources.map((source) => (
          <option data-icon={source.emoji} key={source.id} value={source.id}>
            {source.name}
          </option>
        ))}
      </InlineSelect>
    );
  }

  async function change(value: string, name: string) {
    setBusy(true);
    try {
      await setTransactionCategory(txn.id, value || null);
      showToast(
        tTxns("bulkCategoryChanged", {
          count: 1,
          category: name || tTxns("uncategorized"),
        }),
      );
    } catch {
      showToast(tTxns("transactionUpdateFailed"), "error");
    } finally {
      setBusy(false);
    }
  }

  const category = categories.find((item) => item.id === txn.categoryId);
  return (
    <span
      // The row opens the full editor; its category opens the menu instead.
      onClick={(event) => event.stopPropagation()}
      className="relative inline-flex w-full max-w-full items-center"
    >
      <CategoryMenuButton
        categories={categories}
        value={txn.categoryId ?? ""}
        onChange={(value, name) => void change(value, name)}
        label={t("category")}
        placeholder={category ? t("uncategorized") : t("categorize")}
        required={false}
        disabled={busy || disabled}
        suggest={() => categoryMenu.suggest(txn.merchant, txn.categoryId ?? "")}
        onCreate={categoryMenu.create}
        leading={category && <EntitySymbol emoji={category.emoji} size={16} />}
        className={rowPickerClass(!category)}
      />
    </span>
  );
}

/** Quiet until hovered; a missing category stands out. Shared with group rows. */
export const rowPickerClass = (uncategorized: boolean) =>
  `themed-select-trigger max-w-full rounded-[8px] border py-1 text-[12px] font-semibold outline-none transition ${
    uncategorized
      ? "border-soft-border bg-primary-soft text-primary"
      : "border-edge bg-transparent text-ink hover:border-soft-border hover:bg-track focus:border-primary"
  }`;

function InlineSelect({
  value,
  disabled,
  ariaLabel,
  onChange,
  children,
}: {
  value: string;
  disabled: boolean;
  ariaLabel: string;
  onChange: (value: string) => void | Promise<void>;
  children: React.ReactNode;
}) {
  return (
    <span
      // Stop the row's click-to-edit from firing when interacting with the select.
      onClick={(e) => e.stopPropagation()}
      className="relative inline-flex max-w-full items-center"
    >
      <Select
        value={value}
        disabled={disabled}
        onChange={(event) => void onChange(event.target.value)}
        aria-label={ariaLabel}
        className={rowPickerClass(false)}
      >
        {children}
      </Select>
    </span>
  );
}
