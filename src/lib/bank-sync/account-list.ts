import type { BankAccount, BankConnection, BankSyncStatus } from "./dto";

export interface ListedAccount extends BankAccount {
  bank: BankConnection;
}

/** In the order shown. "cash" holds accounts that are neither, or not known yet. */
export const ACCOUNT_KINDS = ["chequing", "savings", "cash", "cards"] as const;
export type AccountKind = (typeof ACCOUNT_KINDS)[number];

/** Plaid's names for deposit accounts (https://plaid.com/docs/api/accounts). */
const DEPOSIT_KINDS: Record<string, AccountKind> = {
  checking: "chequing",
  "cash management": "chequing",
  savings: "savings",
  "money market": "savings",
  cd: "savings",
  gic: "savings",
};

export function accountKind({ type, subtype }: Pick<BankAccount, "type" | "subtype">): AccountKind {
  if (type === "credit") return "cards";
  return DEPOSIT_KINDS[subtype ?? ""] ?? "cash";
}

/** Every connected account with its bank, by kind. */
export function listAccounts(status: BankSyncStatus | null): ListedAccount[] {
  const all = (status?.connections ?? []).flatMap((bank) =>
    bank.accounts.map((account) => ({ ...account, bank })),
  );
  return ACCOUNT_KINDS.flatMap((kind) => all.filter((account) => accountKind(account) === kind));
}

/** For a list that mixes them. Accounts that share a name also give their last digits. */
export function accountNames(accounts: ListedAccount[]): Map<string, string> {
  return new Map(
    accounts.map(({ id, name, mask }) => [
      id,
      mask && accounts.some((other) => other.id !== id && other.name === name)
        ? `${name} ${mask}`
        : name,
    ]),
  );
}

/** What a group of accounts adds up to, or null unless every balance is known: a total
 *  that skips one would look complete. */
export function totalBalance(accounts: BankAccount[]): number | null {
  let total = 0;
  for (const { balanceCents } of accounts) {
    if (balanceCents === null) return null;
    total += balanceCents;
  }
  return accounts.length ? total : null;
}
