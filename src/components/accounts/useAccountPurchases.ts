"use client";
import { useMemo } from "react";
import { useVisitData } from "@/hooks/useVisitData";
import { fetchBankPending } from "@/lib/bank-sync/client";
import { sortTransactions } from "@/lib/search";
import { useStore } from "@/state/store";

/** What Personal's ledger holds from one bank account, newest first, and what the bank
 *  still calls pending there. `shown` is false in the hidden layout, which must not ask. */
export function useAccountPurchases(accountId: string | undefined, shown: boolean) {
  const userId = useStore((s) => s.user?.id);
  const transactions = useStore((s) => s.transactions);
  const loading = useStore((s) => s.transactionsLoading) && !transactions.length;
  const data = useVisitData(fetchBankPending, shown && userId ? userId : null);
  const rows = useMemo(
    () =>
      sortTransactions(
        transactions.filter((txn) => accountId && txn.bankAccount?.id === accountId),
        "date",
        "desc",
      ),
    [transactions, accountId],
  );
  const pending = useMemo(
    () => (data?.items ?? []).filter((item) => accountId && item.accountId === accountId),
    [data, accountId],
  );
  return { rows, pending, loading };
}
