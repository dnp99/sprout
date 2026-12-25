import { useDesktop } from "@/hooks/useDesktop";
import { useVisitData } from "@/hooks/useVisitData";
import { fetchBankPending } from "@/lib/bank-sync/client";
import type { BankPendingItem } from "@/lib/bank-sync/dto";
import { localCalendarDate } from "@/lib/calendar";
import { useStore } from "@/state/store";

const NONE: BankPendingItem[] = [];

/** Pending bank purchases for the Upcoming part of Personal's list. They have no
 *  category, business or type to filter by, so any filter hides them, and they belong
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
  // Phone and desktop layouts are both mounted; only the visible one should ask.
  const shown = useDesktop() !== mobile;
  const data = useVisitData(fetchBankPending, shown && userId ? userId : null);
  const current = !month || month === localCalendarDate().slice(0, 7);
  return allTypes && unfiltered && current ? (data?.items ?? NONE) : NONE;
}
