"use client";
import { Landmark } from "lucide-react";
import { useTranslations } from "next-intl";
import type { Transaction } from "@/lib/types";

/** Which bank account reported a record, at the top of its editor. The list only
 *  shows a badge, so this is where the account is named. */
export function BankAccountLine({ account }: { account: Transaction["bankAccount"] }) {
  const t = useTranslations("txns");
  if (!account) return null;
  return (
    <p data-bank-account="" className="flex items-center gap-2 text-label text-muted">
      <Landmark size={16} strokeWidth={2} aria-hidden="true" className="flex-none" />
      <span className="min-w-0 truncate">
        {t("bankAccount")}{" "}
        <span className="font-medium text-ink">
          {[account.name, account.mask].filter(Boolean).join(" ")}
        </span>
      </span>
    </p>
  );
}
