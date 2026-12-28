"use client";
import { useTranslations } from "next-intl";
import type { FilterOption } from "@/components/shared/TransactionFilterEditor";
import { useBankSync } from "@/hooks/useBankSync";
import { accountNames, listAccounts } from "@/lib/bank-sync/account-list";
import { accountOrigin, ANY_ORIGIN, bankOrigin } from "@/lib/transactions/origin";

/** Choices for "Added from": each bank with its accounts under it. Undefined, so there is no
 *  such filter, for someone without a bank. `load` asks for the banks, where nothing else
 *  on the page does. */
export function useOriginOptions(applied: string, load: boolean): FilterOption[] | undefined {
  const t = useTranslations("txns");
  const { status } = useBankSync(load);
  const accounts = listAccounts(status);
  if (!accounts.length && applied === ANY_ORIGIN) return undefined;
  const names = accountNames(accounts);
  const options: FilterOption[] = [
    { value: ANY_ORIGIN, label: t("originAll") },
    { value: "bank", label: t("originBank") },
    { value: "manual", label: t("originManual") },
    ...(status?.connections ?? [])
      .filter((bank) => bank.accounts.length)
      .flatMap((bank) => [
        { value: bankOrigin(bank.id), label: bank.institutionName },
        ...accounts
          .filter((account) => account.bank.id === bank.id)
          .map(({ id }) => ({ value: accountOrigin(id), label: names.get(id)!, nested: true })),
      ]),
  ];
  // Still applied, or in a saved view, after its bank was disconnected.
  if (status && !options.some((option) => option.value === applied))
    options.push({ value: applied, label: t("originGone") });
  return options;
}
