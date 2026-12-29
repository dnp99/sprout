"use client";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { LoadingRegion } from "@/components/ui/LoadingIndicator";
import { useBankSync } from "@/hooks/useBankSync";
import type { BankSyncStatus } from "@/lib/bank-sync/dto";
import { useBanks } from "./useBanks";

export const BANK_PRIMARY =
  "action-button min-h-11 rounded-[10px] bg-primary px-4 text-body font-semibold text-onprimary disabled:opacity-50";

export interface LoadedBanks {
  status: BankSyncStatus;
  banks: ReturnType<typeof useBanks>;
  reload: () => Promise<void>;
}

/** Loads the person's banks for what is inside. Render it in the visible layout only,
 *  since it can connect a bank. */
export function BanksReady({ children }: { children: (loaded: LoadedBanks) => ReactNode }) {
  const t = useTranslations("settingsPage.banks");
  const { status, failed, reload, retry } = useBankSync(true);
  const banks = useBanks(reload);
  if (failed)
    return (
      <div className="rounded-[14px] border border-edge bg-card p-5">
        <p role="alert" className="text-body text-ink">
          {t("errAccounts")}
        </p>
        <button type="button" onClick={retry} className={`${BANK_PRIMARY} mt-4`}>
          {t("retry")}
        </button>
      </div>
    );
  return status ? children({ status, banks, reload }) : <LoadingRegion />;
}
