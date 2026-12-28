"use client";
import { useTranslations } from "next-intl";
import { AccountList } from "@/components/accounts/AccountList";
import { AccountOrigin } from "@/components/accounts/AccountRows";
import { AccountsReturn } from "@/components/accounts/AccountsReturn";
import { Balance } from "@/components/accounts/Balance";
import { LastUpdated } from "@/components/accounts/ManageBank";
import { useAccountPurchases } from "@/components/accounts/useAccountPurchases";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { useBankStatus } from "@/hooks/useBankSync";
import { useDesktop } from "@/hooks/useDesktop";
import { listAccounts, type ListedAccount } from "@/lib/bank-sync/account-list";
import { useStore } from "@/state/store";
import { DesktopTransactionList } from "../DesktopTransactionList";

/** Desktop: every account beside the purchases of the chosen one, each scrolling on
 *  its own. The first account is open until another is chosen. */
export function Accounts() {
  const desktop = useDesktop();
  const set = useStore((s) => s.set);
  const id = useStore((s) => s.selectedAccountId);
  const accounts = listAccounts(useBankStatus());
  const selected = accounts.find((account) => account.id === id) ?? accounts[0];
  if (!desktop) return null;
  return (
    <div className="flex min-h-0 flex-1 flex-col pt-4">
      <AccountsReturn />
      <div className="flex min-h-0 flex-1 gap-4">
        <div
          className={`slim-scrollbar min-h-0 overflow-y-auto ${
            selected ? "w-[272px] flex-none xl:w-[340px]" : "mx-auto w-full max-w-[560px]"
          }`}
        >
          <AccountList
            selectedId={selected?.id}
            onSelect={(next) => set({ selectedAccountId: next })}
          />
        </div>
        {selected && <AccountPurchases key={selected.id} account={selected} />}
      </div>
    </div>
  );
}

function AccountPurchases({ account }: { account: ListedAccount }) {
  const t = useTranslations("accounts");
  const { rows, pending, loading } = useAccountPurchases(account.id, true);
  return (
    <section
      aria-label={account.name}
      className="account-purchases desktop-transactions flex min-h-0 min-w-0 flex-1 flex-col overflow-clip rounded-[14px] border border-edge bg-card"
    >
      <header className="flex flex-none items-center justify-between gap-4 px-4 py-3">
        <div className="min-w-0">
          <h2 className="truncate text-[15px] font-bold text-ink">{account.name}</h2>
          <AccountOrigin account={account} />
          <LastUpdated account={account} />
        </div>
        <Balance account={account} large />
      </header>
      {loading ? (
        <SkeletonRows rows={6} className="px-4" />
      ) : rows.length || pending.length ? (
        <DesktopTransactionList
          rows={rows}
          pending={pending}
          byDate
          startOpen
          ascending={false}
          resetKey={account.id}
          searchingAllDates
        />
      ) : (
        <p className="border-t border-edge px-6 py-10 text-center text-body text-muted">
          {t("noPurchases")}
        </p>
      )}
    </section>
  );
}
