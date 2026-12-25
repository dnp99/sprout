"use client";

import { useEffect, useState } from "react";
import { Landmark } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { PageAlert } from "@/components/ui/PageAlert";
import { useDesktop } from "@/hooks/useDesktop";
import { fetchBankSync } from "@/lib/bank-sync/client";
import { abandonMobileHistoryLayers } from "@/lib/pwa/mobile-history";
import { useStore } from "@/state/store";

/** Says on Personal's Home and Transactions that a bank stopped syncing, and opens
 *  Settings to reconnect it. It cannot be dismissed: until then purchases are missing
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
  const [banks, setBanks] = useState<string[]>([]);

  useEffect(() => {
    if (!userId || !shown) return;
    let live = true;
    const load = () => {
      // An installed app is resumed far more often than it is opened anew.
      if (document.visibilityState !== "visible") return;
      fetchBankSync()
        .then(({ enabled, connections }) => {
          if (!live) return;
          // With the feature off nobody can reconnect, so there is nothing to ask.
          const broken = connections.filter((c) => enabled && c.status === "needs_reconnect");
          setBanks(broken.map((c) => c.institutionName));
        })
        .catch(() => {});
    };
    load();
    document.addEventListener("visibilitychange", load);
    return () => {
      live = false;
      document.removeEventListener("visibilitychange", load);
    };
  }, [userId, shown]);

  if (!shown || !banks.length) return null;
  return (
    <div className={className}>
      <PageAlert
        icon={Landmark}
        title={
          banks.length === 1 ? t("one", { bank: banks[0] }) : t("many", { count: banks.length })
        }
        detail={t("detail")}
        action={t("action")}
        onClick={() => {
          // Assigning `location.hash` instead would fire `popstate`, and route
          // sync would answer it by returning to the page the alert is on.
          abandonMobileHistoryLayers();
          router.push("/settings#settings-connected-apps", { scroll: false });
        }}
      />
    </div>
  );
}
