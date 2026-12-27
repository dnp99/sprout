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
