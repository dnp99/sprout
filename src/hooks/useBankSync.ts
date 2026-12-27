"use client";
import { useCallback, useState } from "react";
import { useVisitData } from "@/hooks/useVisitData";
import { fetchBankSync } from "@/lib/bank-sync/client";
import type { BankSyncStatus } from "@/lib/bank-sync/dto";
import { useStore } from "@/state/store";

let asked = 0;
let answered = 0;

/** Whether this person has anything on the Accounts page: they may connect a bank, or
 *  still have one to disconnect after the feature was switched off. */
export const hasBankAccess = (status: BankSyncStatus | null) =>
  !!status && (status.enabled || status.connections.length > 0);

/** The person's banks, or null until known, without asking for them. */
export function useBankStatus(): BankSyncStatus | null {
  const userId = useStore((s) => s.user?.id);
  const saved = useStore((s) => s.bankSync);
  return saved && saved.userId === userId ? saved.status : null;
}

/** The person's banks, asked for now and whenever they return to the app. `shown` is
 *  false in the hidden one of the phone and desktop layouts, which must not ask. */
export function useBankSync(shown: boolean) {
  const userId = useStore((s) => s.user?.id);
  const set = useStore((s) => s.set);
  const status = useBankStatus();
  const [failed, setFailed] = useState(false);
  const reload = useCallback(async () => {
    if (!userId) return;
    const turn = ++asked;
    const next = await fetchBankSync();
    // The sidebar and the page can ask at once; an older answer never wins.
    if (turn < answered) return;
    answered = turn;
    set({ bankSync: { userId, status: next } });
  }, [userId, set]);
  const load = useCallback(async () => {
    try {
      await reload();
      setFailed(false);
    } catch (error) {
      setFailed(true);
      throw error;
    }
  }, [reload]);
  useVisitData(load, shown && userId ? userId : null);
  return { status, failed: failed && !status, reload, retry: () => void load().catch(() => {}) };
}
