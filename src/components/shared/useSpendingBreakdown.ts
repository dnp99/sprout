"use client";

import { useState } from "react";
import type { Transaction } from "@/lib/types";
import { periodMonthKeys, reportTransactionsForMonths, type TrendPeriod } from "@/lib/reports";
import { compareRecordOrder } from "@/lib/record-order";
import { expenseContributionCents } from "@/lib/transactions/reimbursement";

export type SpendingTotal = "income" | "spending" | "net" | "transactions";
type Selection = { total: SpendingTotal } | { category: string };

/** Drill-downs share the report window, including refunds and excluding internal moves. */
export function useSpendingBreakdown(
  transactions: Transaction[],
  period: TrendPeriod,
  month: string,
) {
  const scope = `${period}:${month}`;
  const [active, setActive] = useState<{ scope: string; selection: Selection } | null>(null);
  const selection = active?.scope === scope ? active.selection : null;
  const rows = selection
    ? reportTransactionsForMonths(transactions, periodMonthKeys(period, month))
        .filter((row) => {
          if ("category" in selection)
            return !row.isIncome && row.categoryName === selection.category;
          if (selection.total === "income") return row.isIncome;
          if (selection.total === "spending") return !row.isIncome;
          return true;
        })
        .sort((a, b) =>
          compareRecordOrder({ ...a, date: a.occurredAt }, { ...b, date: b.occurredAt }),
        )
    : [];
  return {
    selection,
    rows,
    categoryCents: rows.reduce((sum, row) => sum + expenseContributionCents(row), 0),
    open: (selection: Selection) => setActive({ scope, selection }),
    close: () => setActive(null),
  };
}
