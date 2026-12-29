"use client";
import { useMemo } from "react";
import { useVisitData } from "@/hooks/useVisitData";
import type { ListedAccount } from "@/lib/bank-sync/account-list";
import { fetchBankPending } from "@/lib/bank-sync/client";
import { sortTransactions } from "@/lib/search";
import { useStore } from "@/state/store";

/** What Personal's ledger holds from these bank accounts, newest first, and what the bank
 *  still calls pending there: of all of them, or of the `chosen` one. `quiet` is when none
 *  of them has any yet. `shown` is false in the hidden layout, which must not ask. */
export function useAccountActivity(accounts: ListedAccount[], shown: boolean, chosen?: string) {
  const userId = useStore((s) => s.user?.id);
  const transactions = useStore((s) => s.transactions);
  const loading = useStore((s) => s.transactionsLoading) && !transactions.length;
  const data = useVisitData(fetchBankPending, shown && userId ? userId : null);
  // Text, because callers build a new array on every render.
  const key = accounts.map(({ id }) => id).join();
  const all = useMemo(() => {
    const ids = new Set(key.split(","));
    return {
      rows: sortTransactions(
        transactions.filter((txn) => txn.bankAccount && ids.has(txn.bankAccount.id)),
        "date",
        "desc",
      ),
      // One saved before its account was recorded is still from one of these.
      pending: key
        ? (data?.items ?? []).filter((item) => !item.accountId || ids.has(item.accountId))
        : [],
    };
  }, [transactions, data, key]);
  const { rows, pending } = useMemo(
    () =>
      chosen
        ? {
            rows: all.rows.filter((txn) => txn.bankAccount?.id === chosen),
            pending: all.pending.filter((item) => item.accountId === chosen),
          }
        : all,
    [all, chosen],
  );
  const quiet = !!key && !loading && !all.rows.length && !all.pending.length;
  return { rows, pending, loading, quiet };
}
