"use client";

import { useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { allocation } from "@/lib/budget";
import {
  amountText,
  parseAmountDraft,
  resolveAmounts,
  type AmountDrafts,
} from "@/lib/budget-plan/draft";
import type { BudgetPlanPatch } from "@/lib/budget-plan/validation";
import { formatBudgetInput } from "@/lib/format";
import { useStore } from "@/state/store";

export interface IncomeDraftRow {
  key: number;
  name: string;
  amount: string;
}

/** Every unsaved edit to the Personal plan. Nothing reaches the store or server
 *  until the caller sends `patch`, so closing the editor can discard it all. */
export function useBudgetPlanDraft() {
  const { locale, poolCents, webBudgets, incomeSources } = useStore(
    useShallow((s) => ({
      locale: s.locale,
      poolCents: s.user.budgetPoolCents,
      webBudgets: s.webBudgets,
      incomeSources: s.incomeSources,
    })),
  );
  const [pool, setPool] = useState<string | null>(null);
  const [categoryDrafts, setCategoryDrafts] = useState<AmountDrafts>({});
  const [incomeDrafts, setIncomeDrafts] = useState<AmountDrafts>({});
  const [newIncome, setNewIncome] = useState<IncomeDraftRow[]>([]);
  const nextKey = useRef(0);

  const savedIncome = Object.fromEntries(incomeSources.map((s) => [s.id, s.expectedMonthlyCents]));
  const parsedPool = pool === null ? poolCents : parseAmountDraft(pool, locale);
  const categories = resolveAmounts(webBudgets, categoryDrafts, locale);
  const income = resolveAmounts(savedIncome, incomeDrafts, locale);
  // A row added by mistake and left blank is not an edit.
  const added = newIncome
    .filter((row) => row.name.trim() || row.amount.trim())
    .map((row) => ({ name: row.name.trim(), cents: parseAmountDraft(row.amount, locale) }));

  const limitCents = parsedPool ?? 0;
  const patch: BudgetPlanPatch = {
    ...(limitCents !== poolCents ? { budgetPoolCents: limitCents } : {}),
    allocations: categories.changed,
    expectedIncome: income.changed,
    newIncomeSources: added.map((row) => ({
      name: row.name,
      emoji: "💼",
      expectedMonthlyCents: row.cents ?? 0,
    })),
  };
  const invalid =
    parsedPool === null ||
    categories.invalid.length > 0 ||
    income.invalid.length > 0 ||
    added.some((row) => row.cents === null);

  return {
    limitCents,
    limitText: pool ?? formatBudgetInput(poolCents, locale),
    setLimit: setPool,
    categoryCents: categories.cents,
    categoryText: (id: string) => amountText(categoryDrafts, id, webBudgets[id] ?? 0, locale),
    setCategory: (id: string, text: string) =>
      setCategoryDrafts((prev) => ({ ...prev, [id]: text })),
    incomeCents:
      Object.values(income.cents).reduce((sum, cents) => sum + cents, 0) +
      added.reduce((sum, row) => sum + (row.cents ?? 0), 0),
    incomeText: (id: string) => amountText(incomeDrafts, id, savedIncome[id] ?? 0, locale),
    setIncome: (id: string, text: string) => setIncomeDrafts((prev) => ({ ...prev, [id]: text })),
    newIncome,
    addIncome: () =>
      setNewIncome((prev) => [...prev, { key: nextKey.current++, name: "", amount: "" }]),
    editNewIncome: (key: number, change: Partial<IncomeDraftRow>) =>
      setNewIncome((prev) => prev.map((row) => (row.key === key ? { ...row, ...change } : row))),
    removeNewIncome: (key: number) => setNewIncome((prev) => prev.filter((row) => row.key !== key)),
    patch,
    invalid,
    missingName: added.some((row) => !row.name),
    over: allocation(categories.cents, limitCents).over,
    dirty:
      invalid ||
      patch.budgetPoolCents !== undefined ||
      Object.keys(patch.allocations).length > 0 ||
      Object.keys(patch.expectedIncome).length > 0 ||
      added.length > 0,
  };
}

export type BudgetPlanDraft = ReturnType<typeof useBudgetPlanDraft>;
