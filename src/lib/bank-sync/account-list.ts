import type { BankAccount, BankConnection, BankSyncStatus } from "./dto";

export interface ListedAccount extends BankAccount {
  bank: BankConnection;
}

/** Every connected account with its bank, cash accounts before credit cards. */
export function listAccounts(status: BankSyncStatus | null): ListedAccount[] {
  const all = (status?.connections ?? []).flatMap((bank) =>
    bank.accounts.map((account) => ({ ...account, bank })),
  );
  return [
    ...all.filter((account) => account.type !== "credit"),
    ...all.filter((account) => account.type === "credit"),
  ];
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
