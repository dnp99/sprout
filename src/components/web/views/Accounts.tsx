"use client";
import { useTranslations } from "next-intl";
import { AccountList } from "@/components/accounts/AccountList";
import { AccountOrigin } from "@/components/accounts/AccountRows";
import { AccountsReturn } from "@/components/accounts/AccountsReturn";
import { Balance } from "@/components/accounts/Balance";
import { LastUpdated } from "@/components/accounts/ManageBank";
import { NoActivity } from "@/components/accounts/NoActivity";
import { useAccountActivity } from "@/components/accounts/useAccountActivity";
import { RowAccounts } from "@/components/shared/row-account";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { useBankStatus } from "@/hooks/useBankSync";
import { useDesktop } from "@/hooks/useDesktop";
import { accountNames, listAccounts, type ListedAccount } from "@/lib/bank-sync/account-list";
import { useStore } from "@/state/store";
import { DesktopTransactionList } from "../DesktopTransactionList";

/** Desktop: every account beside the activity of the chosen one, or of all of them until
 *  one is chosen, each scrolling on its own. Just the accounts until there is some. */
export function Accounts() {
  const desktop = useDesktop();
  const set = useStore((s) => s.set);
  const id = useStore((s) => s.selectedAccountId);
  const accounts = listAccounts(useBankStatus());
  const chosen = accounts.find((account) => account.id === id);
  const activity = useAccountActivity(accounts, desktop, chosen?.id);
  const { quiet } = activity;
  // One account needs no choice between it and all of them.
  const open = quiet ? [] : chosen ? [chosen] : accounts;
  if (!desktop) return null;
  return (
    <div className="flex min-h-0 flex-1 flex-col pt-4">
      <AccountsReturn />
      <div className="flex min-h-0 flex-1 items-start gap-4">
        <div
          className={`slim-scrollbar max-h-full min-h-0 overflow-y-auto ${
            open.length ? "w-[272px] flex-none xl:w-[340px]" : "mx-auto w-full max-w-[560px]"
          }`}
        >
          <AccountList
            quiet={quiet}
            selectedId={open.length === 1 ? open[0].id : null}
            onSelect={(next) => set({ selectedAccountId: next ?? "" })}
          />
        </div>
        {open.length > 0 && (
          <AccountActivity key={chosen?.id ?? "all"} accounts={open} activity={activity} />
        )}
      </div>
    </div>
  );
}

/** Fills the height only when there is a list to scroll. */
function AccountActivity({
  accounts,
  activity: { rows, pending, loading },
}: {
  accounts: ListedAccount[];
  activity: ReturnType<typeof useAccountActivity>;
}) {
  const t = useTranslations("accounts");
  const single = accounts.length === 1 ? accounts[0] : null;
  const empty = !loading && !rows.length && !pending.length;
  const title = single?.name ?? t("all");
  return (
    <section
      aria-label={title}
      className={`account-purchases desktop-transactions flex min-h-0 min-w-0 flex-1 flex-col overflow-clip rounded-[14px] border border-edge bg-card ${
        empty ? "" : "self-stretch"
      }`}
    >
      <header className="flex flex-none items-center justify-between gap-4 px-4 py-3">
        <div className="min-w-0">
          <h2 className="truncate text-[15px] font-bold text-ink">{title}</h2>
          {single && <AccountOrigin account={single} />}
          {single && <LastUpdated account={single} />}
        </div>
        {single && <Balance account={single} large />}
      </header>
      {loading ? (
        <SkeletonRows rows={6} className="px-4" />
      ) : empty ? (
        <div className="border-t border-edge px-4 py-4">
          <NoActivity accounts={accounts} />
        </div>
      ) : (
        <RowAccounts value={single ? null : accountNames(accounts)}>
          <DesktopTransactionList
            rows={rows}
            pending={pending}
            byDate
            startOpen
            ascending={false}
            resetKey={single?.id ?? "all"}
            searchingAllDates
          />
        </RowAccounts>
      )}
    </section>
  );
}
