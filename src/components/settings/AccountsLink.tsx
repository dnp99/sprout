"use client";
import { ChevronRight, Landmark } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { openAccounts } from "@/components/accounts/open-accounts";

/** Settings → Banks: banks live on the Accounts page, which phones reach from here. */
export function AccountsLink() {
  const t = useTranslations();
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => openAccounts(router.push)}
      className="flex min-h-14 w-full items-center gap-3 rounded-[14px] border border-edge bg-card p-5 text-left transition hover:bg-track focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <Landmark size={17} strokeWidth={2} aria-hidden="true" className="flex-none text-primary" />
      <span className="min-w-0 flex-1">
        <span className="block text-body font-semibold text-ink">{t("nav.accounts")}</span>
        <span className="block text-label text-muted">{t("accounts.linkHint")}</span>
      </span>
      <ChevronRight size={16} strokeWidth={2} aria-hidden="true" className="flex-none text-muted" />
    </button>
  );
}
