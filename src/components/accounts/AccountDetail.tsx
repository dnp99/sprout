"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { MobileTransactionList } from "@/components/mobile/MobileTransactionList";
import { BackButton } from "@/components/ui/headers";
import { LoadingRegion } from "@/components/ui/LoadingIndicator";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { useBankStatus } from "@/hooks/useBankSync";
import { useDesktop } from "@/hooks/useDesktop";
import { useLedgerDays } from "@/hooks/useLedgerDays";
import { listAccounts } from "@/lib/bank-sync/account-list";
import { personalDayRow } from "@/lib/transactions/day-groups";
import { useStore } from "@/state/store";
import { AccountOrigin } from "./AccountRows";
import { Balance, BalanceEye } from "./Balance";
import { LastUpdated } from "./ManageBank";
import { useAccountPurchases } from "./useAccountPurchases";

const none = () => false;

/** Phone: one account's purchases, pending ones first. */
export function AccountDetail() {
  const t = useTranslations("accounts");
  const goMobile = useStore((s) => s.goMobile);
  // Settings → Banks opens an account over itself, without changing the address.
  const from = usePathname() === "/settings" ? "settings" : "accounts";
  const id = useStore((s) => s.selectedAccountId);
  const desktop = useDesktop();
  const status = useBankStatus();
  const account = listAccounts(status).find((item) => item.id === id);
  const { rows, pending, loading } = useAccountPurchases(account?.id, !desktop);
  const dayRows = rows.map(personalDayRow);
  const days = useLedgerDays(dayRows, dayRows, {
    byDate: true,
    startOpen: true,
    isSelected: none,
    pending: pending.length,
  });
  // Disconnected meanwhile, on another device for example.
  useEffect(() => {
    if (!account) goMobile(from);
  }, [account, goMobile, from]);
  if (!account) return <LoadingRegion />;
  return (
    // The same compact rows as Transactions.
    <div data-workspace="transactions" className="px-4 pb-4">
      <div className="mb-2 flex items-center gap-1">
        <BackButton onClick={() => goMobile(from)} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[18px] font-bold text-ink">{account.name}</h2>
          <AccountOrigin account={account} />
        </div>
        <Balance account={account} large />
      </div>
      <div className="mb-1 flex items-center justify-between gap-3 pl-1">
        <LastUpdated account={account} />
        <BalanceEye accounts={[account]} />
      </div>
      {loading ? (
        <SkeletonRows rows={6} className="mt-2" />
      ) : rows.length || pending.length ? (
        <MobileTransactionList
          scope={`account:${account.id}`}
          rows={rows}
          pending={pending}
          days={days}
        />
      ) : (
        <p className="rounded-[14px] border border-edge bg-card px-6 py-10 text-center text-body text-muted">
          {t("noPurchases")}
        </p>
      )}
    </div>
  );
}
