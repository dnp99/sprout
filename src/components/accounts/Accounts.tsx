"use client";
import { useBankStatus } from "@/hooks/useBankSync";
import { useDesktop } from "@/hooks/useDesktop";
import { listAccounts } from "@/lib/bank-sync/account-list";
import { useStore } from "@/state/store";
import { AccountList } from "./AccountList";
import { AccountsReturn } from "./AccountsReturn";
import { useAccountActivity } from "./useAccountActivity";

/** Phone: the list; an account opens on its own screen (`AccountDetail`). */
export function Accounts() {
  const set = useStore((s) => s.set);
  const desktop = useDesktop();
  const { quiet } = useAccountActivity(listAccounts(useBankStatus()), !desktop);
  if (desktop) return null;
  return (
    <div className="px-4 pb-4">
      <AccountsReturn />
      <AccountList
        quiet={quiet}
        onSelect={(id) => set({ selectedAccountId: id ?? "", mobileScreen: "accountDetail" })}
      />
    </div>
  );
}
