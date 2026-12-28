import { useMemo } from "react";
import { useOriginMatch } from "@/hooks/useOriginMatch";
import { useDesktop } from "@/hooks/useDesktop";
import { useVisitData } from "@/hooks/useVisitData";
import { fetchBankPending } from "@/lib/bank-sync/client";
import type { BankPendingItem } from "@/lib/bank-sync/dto";
import { localCalendarDate } from "@/lib/calendar";
import { useStore } from "@/state/store";

const NONE: BankPendingItem[] = [];

/** Pending bank purchases for the Upcoming part of Personal's list. They have no
 *  category, business or type to filter by, so any filter but their bank hides them, and they belong
 *  to now, so only the current month (or all dates, `month` undefined) shows them. */
export function useBankPending({
  mobile = false,
  allTypes,
  month,
}: {
  mobile?: boolean;
  allTypes: boolean;
  month: string | undefined;
}): BankPendingItem[] {
  const userId = useStore((s) => s.user?.id);
  const unfiltered = useStore(
    (s) =>
      s.txnBusinessId === "all" &&
      s.txnQuickType === "all" &&
      s.txnCategory === "all" &&
      !s.txnCategoryIds.length &&
      ![s.txnQuery, s.txnAmountMin, s.txnAmountMax, s.webDateFrom, s.webDateTo].some(Boolean),
  );
  const origin = useOriginMatch();
  const anyBank = useStore((s) => s.txnOrigin === "bank");
  // Phone and desktop layouts are both mounted; only the visible one should ask.
  const shown = useDesktop() !== mobile;
  const data = useVisitData(fetchBankPending, shown && userId ? userId : null);
  const current = !month || month === localCalendarDate().slice(0, 7);
  return useMemo(() => {
    if (!allTypes || !unfiltered || !current || !data) return NONE;
    // Every one is from a bank, even one saved before its account was recorded.
    if (!origin || anyBank) return data.items;
    return data.items.filter((item) => item.accountId && origin(item.accountId));
  }, [allTypes, unfiltered, current, data, origin, anyBank]);
}
