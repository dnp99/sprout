"use client";
import { useMemo } from "react";
import { useVisitData } from "@/hooks/useVisitData";
import type { ListedAccount } from "@/lib/bank-sync/account-list";
import { isGroupItem, sortActivity } from "@/lib/bank-sync/activity";
import { fetchBankPending, fetchGroupPurchases } from "@/lib/bank-sync/client";
import { useStore } from "@/state/store";

/** What Personal and the person's groups hold from these bank accounts, newest first, and
 *  what the bank still calls pending there: of all of them, or of the `chosen` one. `quiet`
 *  is when none of them has any yet. `shown` is false in the hidden layout, which must not
 *  ask. */
export function useAccountActivity(accounts: ListedAccount[], shown: boolean, chosen?: string) {
  const userId = useStore((s) => s.user?.id);
  const transactions = useStore((s) => s.transactions);
  const loading = useStore((s) => s.transactionsLoading) && !transactions.length;
  const asker = shown && userId ? userId : null;
  const data = useVisitData(fetchBankPending, asker);
  // Moving a purchase to a group takes it out of Personal, so ask again for the group's.
  const fromBank = useMemo(() => transactions.filter((txn) => txn.bankAccount), [transactions]);
  const grouped = useVisitData(fetchGroupPurchases, asker, fromBank.length);
  // Text, because callers build a new array on every render.
  const key = accounts.map(({ id }) => id).join();
  const all = useMemo(() => {
    const ids = new Set(key.split(","));
    return {
      rows: sortActivity([
        ...fromBank.filter((txn) => ids.has(txn.bankAccount!.id)),
        ...(grouped?.items ?? []).filter((item) => ids.has(item.accountId)),
      ]),
      // One saved before its account was recorded is still from one of these.
      pending: key
        ? (data?.items ?? []).filter((item) => !item.accountId || ids.has(item.accountId))
        : [],
    };
  }, [fromBank, grouped, data, key]);
  const { rows, pending } = useMemo(
    () =>
      chosen
        ? {
            rows: all.rows.filter((row) =>
              isGroupItem(row) ? row.accountId === chosen : row.bankAccount?.id === chosen,
            ),
            pending: all.pending.filter((item) => item.accountId === chosen),
          }
        : all,
    [all, chosen],
  );
  const quiet = !!key && !loading && !all.rows.length && !all.pending.length;
  return { rows, pending, loading, quiet };
}
