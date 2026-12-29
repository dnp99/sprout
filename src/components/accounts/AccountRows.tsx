"use client";
import { ChevronRight, CreditCard, Landmark, Layers } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ListedAccount } from "@/lib/bank-sync/account-list";
import { Balance, BalanceTotal } from "./Balance";

const ROW =
  "flex min-h-14 w-full items-center gap-3 border-t border-edge px-4 py-2.5 text-left first:border-t-0";
const rowClass = (selected: boolean) =>
  `${ROW} transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary ${
    selected ? "bg-primary-soft" : "hover:bg-track"
  }`;

/** Opens the activity of every account together. */
export function AllAccountsRow({
  selected,
  onSelect,
}: {
  selected: boolean;
  onSelect: (id: null) => void;
}) {
  const t = useTranslations("accounts");
  return (
    <div className="overflow-hidden rounded-[14px] border border-edge bg-card">
      <button
        type="button"
        aria-current={selected || undefined}
        onClick={() => onSelect(null)}
        className={rowClass(selected)}
      >
        <Layers size={17} strokeWidth={2} aria-hidden="true" className="flex-none text-primary" />
        <span className="min-w-0 flex-1 text-body font-semibold text-ink">{t("all")}</span>
        <ChevronRight
          size={16}
          strokeWidth={2}
          aria-hidden="true"
          className="flex-none text-muted"
        />
      </button>
    </div>
  );
}

/** One kind of account under its heading. `selectedId` marks the one open beside it. */
export function AccountRows({
  title,
  accounts,
  selectedId,
  onSelect,
}: {
  title: string;
  accounts: ListedAccount[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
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
          <AccountRow
            key={account.id}
            account={account}
            selected={account.id === selectedId}
            onSelect={onSelect}
          />
        ))}
      </div>
    </section>
  );
}

/** One account, opening its purchases. `underBank` is for a list headed by the bank's
 *  own name, which the row then leaves out. Without `onSelect` there is nothing to open. */
export function AccountRow({
  account,
  selected = false,
  underBank = false,
  onSelect,
}: {
  account: ListedAccount;
  selected?: boolean;
  underBank?: boolean;
  onSelect?: (id: string) => void;
}) {
  const Icon = account.type === "credit" ? CreditCard : Landmark;
  const content = (
    <>
      <Icon size={17} strokeWidth={2} aria-hidden="true" className="flex-none text-primary" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-body font-semibold text-ink">{account.name}</span>
        <AccountOrigin account={account} underBank={underBank} />
      </span>
      <Balance account={account} />
      {onSelect && (underBank || !account.bank.showsBalances) && (
        <ChevronRight
          size={16}
          strokeWidth={2}
          aria-hidden="true"
          className="flex-none text-muted"
        />
      )}
    </>
  );
  if (!onSelect) return <div className={ROW}>{content}</div>;
  return (
    <button
      type="button"
      aria-current={selected || undefined}
      onClick={() => onSelect(account.id)}
      className={rowClass(selected)}
    >
      {content}
    </button>
  );
}

/** "Example Bank · Ends in 1234", which tells apart accounts with the same name. */
export function AccountOrigin({
  account,
  underBank = false,
}: {
  account: ListedAccount;
  underBank?: boolean;
}) {
  const t = useTranslations("settingsPage.banks");
  return (
    <span className="block break-words text-meta text-muted">
      {!underBank && <b className="font-bold text-ink">{account.bank.institutionName}</b>}
      {!underBank && account.mask && " · "}
      {account.mask && t("endsIn", { mask: account.mask })}
    </span>
  );
}
