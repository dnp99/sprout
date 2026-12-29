"use client";

import { useSyncExternalStore } from "react";
import { Landmark } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { openAccounts } from "@/components/accounts/open-accounts";
import { PageAlert } from "@/components/ui/PageAlert";
import { useDesktop } from "@/hooks/useDesktop";
import { useVisitData } from "@/hooks/useVisitData";
import { fetchBankSync } from "@/lib/bank-sync/client";
import type { BankConnection } from "@/lib/bank-sync/dto";
import { devicePreference } from "@/lib/device-preference";
import { useStore } from "@/state/store";

const dismissed = devicePreference("sprout-bank-sign-in-dismissed", "");

/** One interruption of one bank. Its last sync can only move once it is reconnected, so
 *  dismissing this says nothing about the next time the bank stops. */
const interruption = (bank: BankConnection) => `${bank.id}@${bank.lastSyncedAt ?? ""}`;

/** Says on Personal's Home and Transactions that a bank stopped syncing, and opens
 *  Accounts to reconnect it. Dismissing hides it on this device until that bank stops
 *  again; Accounts and Settings go on saying so, since purchases are still missing. */
export function BankSignInAlert({
  mobile = false,
  className = "",
}: {
  mobile?: boolean;
  className?: string;
}) {
  const t = useTranslations("bankSignIn");
  const hidden = useSyncExternalStore(dismissed.subscribe, dismissed.get, () => "").split(" ");
  const userId = useStore((s) => s.user.id);
  const router = useRouter();
  // Phone and desktop layouts are both mounted; only the visible one should ask.
  const shown = useDesktop() !== mobile;
  const data = useVisitData(fetchBankSync, shown && userId ? userId : null);
  // With the feature off nobody can reconnect, so there is nothing to ask.
  const stopped = (data?.enabled ? data.connections : []).filter(
    (connection) => connection.status === "needs_reconnect",
  );
  const banks = stopped
    .filter((connection) => !hidden.includes(interruption(connection)))
    .map((connection) => connection.institutionName);

  if (!banks.length) return null;
  return (
    <div className={className}>
      <PageAlert
        icon={Landmark}
        title={
          banks.length === 1 ? t("one", { bank: banks[0] }) : t("many", { count: banks.length })
        }
        detail={t("detail")}
        action={t("action")}
        onClick={() => openAccounts(router.push)}
        // Replacing the list also forgets interruptions that are over.
        onDismiss={() => dismissed.set(stopped.map(interruption).join(" "))}
        dismissLabel={t("dismiss")}
      />
    </div>
  );
}
