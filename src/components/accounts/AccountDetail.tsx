"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { MobileTransactionList } from "@/components/mobile/MobileTransactionList";
import { RowAccounts } from "@/components/shared/row-account";
import { BackButton } from "@/components/ui/headers";
import { LoadingRegion } from "@/components/ui/LoadingIndicator";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { useBankStatus } from "@/hooks/useBankSync";
import { useDesktop } from "@/hooks/useDesktop";
import { useLedgerDays } from "@/hooks/useLedgerDays";
import { accountNames, listAccounts } from "@/lib/bank-sync/account-list";
import { personalDayRow } from "@/lib/transactions/day-groups";
import { useStore } from "@/state/store";
import { AccountOrigin } from "./AccountRows";
import { Balance, BalanceEye } from "./Balance";
import { LastUpdated } from "./ManageBank";
import { NoActivity } from "./NoActivity";
import { useAccountActivity } from "./useAccountActivity";

const none = () => false;

/** Phone: the activity of one account, or of all of them, pending first. */
export function AccountDetail() {
  const t = useTranslations("accounts");
  const goMobile = useStore((s) => s.goMobile);
  // Settings → Banks opens an account over itself, without changing the address.
  const from = usePathname() === "/settings" ? "settings" : "accounts";
  const id = useStore((s) => s.selectedAccountId);
  const desktop = useDesktop();
  const status = useBankStatus();
  const all = listAccounts(status);
  const account = all.find((item) => item.id === id);
  const accounts = account ? [account] : id ? [] : all;
  const { rows, pending, loading } = useAccountActivity(all, !desktop, account?.id);
  const dayRows = rows.map(personalDayRow);
  const days = useLedgerDays(dayRows, dayRows, {
    byDate: true,
    startOpen: true,
    isSelected: none,
    pending: pending.length,
  });
  const missing = !accounts.length;
  // Disconnected meanwhile, on another device for example.
  useEffect(() => {
    if (missing) goMobile(from);
  }, [missing, goMobile, from]);
  if (missing) return <LoadingRegion />;
  return (
    // The same compact rows as Transactions.
    <div data-workspace="transactions" className="px-4 pb-4">
      <div className="mb-2 flex items-center gap-1">
        <BackButton onClick={() => goMobile(from)} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[18px] font-bold text-ink">{account?.name ?? t("all")}</h2>
          {account && <AccountOrigin account={account} />}
        </div>
        {account && <Balance account={account} large />}
      </div>
      {account && (
        <div className="mb-1 flex items-center justify-between gap-3 pl-1">
          <LastUpdated account={account} />
          <BalanceEye accounts={[account]} />
        </div>
      )}
      {loading ? (
        <SkeletonRows rows={6} className="mt-2" />
      ) : rows.length || pending.length ? (
        <RowAccounts value={account ? null : accountNames(accounts)}>
          <MobileTransactionList
            scope={`account:${account?.id ?? "all"}`}
            rows={rows}
            pending={pending}
            days={days}
          />
        </RowAccounts>
      ) : (
        <div className="rounded-[14px] border border-edge bg-card px-4 py-4">
          <NoActivity accounts={accounts} />
        </div>
      )}
    </div>
  );
}
