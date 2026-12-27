"use client";
import { ChevronRight, CreditCard, Landmark } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ListedAccount } from "@/lib/bank-sync/account-list";
import { Balance, BalanceTotal } from "./Balance";

/** One kind of account under its heading. `selectedId` marks the one open beside it. */
export function AccountRows({
  title,
  accounts,
  selectedId,
  onSelect,
}: {
  title: string;
  accounts: ListedAccount[];
  selectedId?: string;
  onSelect: (id: string) => void;
}) {
  if (!accounts.length) return null;
  return (
    <section aria-label={title}>
      <div className="flex items-baseline justify-between gap-3 px-1 pb-1.5 text-label font-semibold">
        <h2 className="text-muted">{title}</h2>
        <BalanceTotal accounts={accounts} />
      </div>
      <div className="overflow-hidden rounded-[14px] border border-edge bg-card">
        {accounts.map((account) => (
          <button
            key={account.id}
            type="button"
            aria-current={account.id === selectedId || undefined}
            onClick={() => onSelect(account.id)}
            className={`flex min-h-14 w-full items-center gap-3 border-t border-edge px-4 py-2.5 text-left transition first:border-t-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary ${
              account.id === selectedId ? "bg-primary-soft" : "hover:bg-track"
            }`}
          >
            <span className="flex-none text-primary">
              {account.type === "credit" ? (
                <CreditCard size={17} strokeWidth={2} aria-hidden="true" />
              ) : (
                <Landmark size={17} strokeWidth={2} aria-hidden="true" />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-body font-semibold text-ink">
                {account.name}
              </span>
              <AccountOrigin account={account} />
            </span>
            {account.bank.showsBalances ? (
              <Balance account={account} />
            ) : (
              <ChevronRight
                size={16}
                strokeWidth={2}
                aria-hidden="true"
                className="flex-none text-muted"
              />
            )}
          </button>
        ))}
      </div>
    </section>
  );
}

/** "Example Bank · Ends in 1234", which tells apart accounts with the same name. */
export function AccountOrigin({ account }: { account: ListedAccount }) {
  const t = useTranslations("settingsPage.banks");
  return (
    <span className="block break-words text-meta text-muted">
      {[account.bank.institutionName, account.mask && t("endsIn", { mask: account.mask })]
        .filter(Boolean)
        .join(" · ")}
    </span>
  );
}
