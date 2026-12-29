"use client";
import { Eye, EyeOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import { totalBalance, type ListedAccount } from "@/lib/bank-sync/account-list";
import { formatMoney } from "@/lib/format";
import type { AppLocale } from "@/lib/locale";
import { useStore } from "@/state/store";

/** An amount and, for a card, whether it is owed or in their favour. `unread` replaces
 *  an amount that cannot be read aloud. */
function useBalance(cents: number | null, card: boolean) {
  const t = useTranslations("accounts");
  const { locale } = useFormatters();
  const hidden = useStore((s) => s.balancesHidden);
  if (cents === null) return { amount: "—", note: null, unread: t("noBalance") };
  if (hidden) return { amount: hiddenAmount(locale), note: null, unread: t("balanceHidden") };
  return {
    unread: null,
    amount: formatMoney(card ? Math.abs(cents) : cents, { locale }),
    note: !card || cents === 0 ? null : cents > 0 ? t("owed") : t("credit"),
  };
}

/** The same for every amount, with the "$" on the side this language writes it. Not dots,
 *  which look like the menu beside each transaction, nor a bar, which looks like loading. */
const hiddenAmount = (locale: AppLocale) =>
  formatMoney(0, { locale }).startsWith("$") ? "$****" : "****\u00a0$";

/** One account's balance. Nothing until the person agreed to balances, and a dash when
 *  the bank gives none, because $0 would be a claim. */
export function Balance({ account, large }: { account: ListedAccount; large?: boolean }) {
  const { amount, note, unread } = useBalance(account.balanceCents, account.type === "credit");
  if (!account.bank.showsBalances) return null;
  return (
    <span className="block flex-none text-right tabular-nums">
      <span
        className={`block text-ink ${large ? "text-[18px] font-bold" : "text-body font-semibold"}`}
      >
        {unread && <span className="sr-only">{unread}</span>}
        <span aria-hidden={!!unread || undefined}>{amount}</span>
      </span>
      {note && <span className="block text-meta text-muted">{note}</span>}
    </span>
  );
}

/** A group's total, left out unless every balance in it is known. */
export function BalanceTotal({ accounts }: { accounts: ListedAccount[] }) {
  const total = totalBalance(accounts);
  const { amount, note, unread } = useBalance(total, accounts[0]?.type === "credit");
  if (total === null) return null;
  return (
    <span className="tabular-nums text-ink">
      {unread && <span className="sr-only">{unread}</span>}
      <span aria-hidden={!!unread || undefined}>{amount}</span>
      {note && <span className="font-medium text-muted"> {note}</span>}
    </span>
  );
}

/** Hides or shows every balance on this device. Absent while there is none to hide. */
export function BalanceEye({ accounts }: { accounts: ListedAccount[] }) {
  const t = useTranslations("accounts");
  const hidden = useStore((s) => s.balancesHidden);
  const setHidden = useStore((s) => s.setBalancesHidden);
  if (!accounts.some((account) => account.balanceCents !== null)) return null;
  const Icon = hidden ? EyeOff : Eye;
  const label = t(hidden ? "revealBalances" : "hideBalances");
  return (
    <button
      type="button"
      onClick={() => setHidden(!hidden)}
      aria-label={label}
      title={label}
      className="flex h-11 w-11 flex-none items-center justify-center rounded-[10px] text-muted transition hover:bg-track hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <Icon size={17} strokeWidth={2} aria-hidden="true" />
    </button>
  );
}
