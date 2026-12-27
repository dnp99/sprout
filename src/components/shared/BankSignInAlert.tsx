"use client";

import { Landmark } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { openAccounts } from "@/components/accounts/open-accounts";
import { PageAlert } from "@/components/ui/PageAlert";
import { useDesktop } from "@/hooks/useDesktop";
import { useVisitData } from "@/hooks/useVisitData";
import { fetchBankSync } from "@/lib/bank-sync/client";
import { useStore } from "@/state/store";

/** Says on Personal's Home and Transactions that a bank stopped syncing, and opens
 *  Accounts to reconnect it. It cannot be dismissed: until then purchases are missing
 *  from every total, so it is there on each visit. */
export function BankSignInAlert({
  mobile = false,
  className = "",
}: {
  mobile?: boolean;
  className?: string;
}) {
  const t = useTranslations("bankSignIn");
  const userId = useStore((s) => s.user.id);
  const router = useRouter();
  // Phone and desktop layouts are both mounted; only the visible one should ask.
  const shown = useDesktop() !== mobile;
  const data = useVisitData(fetchBankSync, shown && userId ? userId : null);
  // With the feature off nobody can reconnect, so there is nothing to ask.
  const banks = (data?.enabled ? data.connections : [])
    .filter((connection) => connection.status === "needs_reconnect")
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
      />
    </div>
  );
}
