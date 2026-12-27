"use client";
import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import { totalBalance, type ListedAccount } from "@/lib/bank-sync/account-list";
import { formatMoney } from "@/lib/format";

/** An amount and, for a card, whether it is owed or in their favour. */
function useBalance(cents: number | null, card: boolean) {
  const t = useTranslations("accounts");
  const { locale } = useFormatters();
  if (cents === null) return { amount: "—", note: null };
  return {
    amount: formatMoney(card ? Math.abs(cents) : cents, { locale }),
    note: !card || cents === 0 ? null : cents > 0 ? t("owed") : t("credit"),
  };
}

/** One account's balance. Nothing until the person agreed to balances, and a dash when
 *  the bank gives none, because $0 would be a claim. */
export function Balance({ account, large }: { account: ListedAccount; large?: boolean }) {
  const t = useTranslations("accounts");
  const { amount, note } = useBalance(account.balanceCents, account.type === "credit");
  if (!account.bank.showsBalances) return null;
  return (
    <span className="block flex-none text-right tabular-nums">
      <span
        className={`block text-ink ${large ? "text-[18px] font-bold" : "text-body font-semibold"}`}
      >
        {account.balanceCents === null && <span className="sr-only">{t("noBalance")}</span>}
        <span aria-hidden={account.balanceCents === null || undefined}>{amount}</span>
      </span>
      {note && <span className="block text-meta text-muted">{note}</span>}
    </span>
  );
}

/** A group's total, left out unless every balance in it is known. */
export function BalanceTotal({ accounts }: { accounts: ListedAccount[] }) {
  const total = totalBalance(accounts);
  const { amount, note } = useBalance(total, accounts[0]?.type === "credit");
  if (total === null) return null;
  return (
    <span className="tabular-nums text-ink">
      {amount}
      {note && <span className="font-medium text-muted"> {note}</span>}
    </span>
  );
}
