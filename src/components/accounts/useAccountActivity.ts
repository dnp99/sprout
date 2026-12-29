"use client";
import { useMemo } from "react";
import { useVisitData } from "@/hooks/useVisitData";
import type { ListedAccount } from "@/lib/bank-sync/account-list";
import { fetchBankPending } from "@/lib/bank-sync/client";
import { sortTransactions } from "@/lib/search";
import { useStore } from "@/state/store";

/** What Personal's ledger holds from these bank accounts, newest first, and what the bank
 *  still calls pending there. `shown` is false in the hidden layout, which must not ask. */
export function useAccountActivity(accounts: ListedAccount[], shown: boolean) {
  const userId = useStore((s) => s.user?.id);
  const transactions = useStore((s) => s.transactions);
  const loading = useStore((s) => s.transactionsLoading) && !transactions.length;
  const data = useVisitData(fetchBankPending, shown && userId ? userId : null);
  // Text, because callers build a new array on every render.
  const key = accounts.map(({ id }) => id).join();
  const rows = useMemo(() => {
    const ids = new Set(key.split(","));
    return sortTransactions(
      transactions.filter((txn) => txn.bankAccount && ids.has(txn.bankAccount.id)),
      "date",
      "desc",
    );
  }, [transactions, key]);
  const pending = useMemo(() => {
    const ids = new Set(key.split(","));
    return (data?.items ?? []).filter((item) => item.accountId && ids.has(item.accountId));
  }, [data, key]);
  return { rows, pending, loading };
}
