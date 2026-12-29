"use client";
import { useEffect } from "react";
import { ChevronRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { openPersonalSettings } from "@/components/settings/open-settings";
import { hasBankAccess, useBankStatus } from "@/hooks/useBankSync";
import { ACCOUNT_KINDS, accountKind, listAccounts } from "@/lib/bank-sync/account-list";
import { useStore } from "@/state/store";
import { AccountRows, AllAccountsRow } from "./AccountRows";
import { BalanceEye } from "./Balance";
import { BankConnections } from "./BankList";
import { BankNotices, BankProblem } from "./BankNotices";
import { ActivityHint } from "./NoActivity";
import { BanksReady } from "./BanksReady";

/** The Accounts page's list: every account by kind. Banks are looked after in Settings,
 *  except that someone without an account yet can connect one here. */
export function AccountList({
  selectedId,
  quiet,
  onSelect,
}: {
  /** Null when all of them are open together; absent where nothing is open beside it. */
  selectedId?: string | null;
  /** No account has any activity yet, so there is nothing to open. */
  quiet: boolean;
  /** Null for all of them. */
  onSelect: (id: string | null) => void;
}) {
  const a = useTranslations("accounts");
  const router = useRouter();
  const set = useStore((s) => s.set);
  const known = useBankStatus();

  // The address can be typed or bookmarked, but the page is only for people with banks.
  const denied = !!known && !hasBankAccess(known);
  useEffect(() => {
    if (denied) set({ webView: "overview", mobileScreen: "home" });
  }, [denied, set]);

  return (
    <BanksReady>
      {({ status, banks, reload }) => {
        if (denied) return null;
        const accounts = listAccounts(status);
        if (!accounts.length)
          return <BankConnections status={status} banks={banks} reload={reload} />;
        return (
          <div className="space-y-5">
            <BankNotices status={status} banks={banks} />
            <BankProblem banks={banks} />
            <div className="!-mb-2 flex min-h-11 items-center justify-between gap-3 pl-1">
              <button
                type="button"
                onClick={() => openPersonalSettings("banks", false, router.push)}
                className="flex min-h-11 items-center gap-1 rounded-[10px] text-label font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {a("manageBanks")}
                <ChevronRight size={15} strokeWidth={2} aria-hidden="true" />
              </button>
              <BalanceEye accounts={accounts} />
            </div>
            {accounts.length > 1 && !quiet && (
              <AllAccountsRow selected={selectedId === null} onSelect={onSelect} />
            )}
            {ACCOUNT_KINDS.map((kind) => (
              <AccountRows
                key={kind}
                title={a(kind)}
                accounts={accounts.filter((account) => accountKind(account) === kind)}
                selectedId={selectedId}
                onSelect={quiet ? undefined : onSelect}
              />
            ))}
            {quiet && (
              <div className="px-1">
                <ActivityHint accounts={accounts} />
              </div>
            )}
          </div>
        );
      }}
    </BanksReady>
  );
}
