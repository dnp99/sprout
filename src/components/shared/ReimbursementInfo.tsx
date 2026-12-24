"use client";

import { Info } from "lucide-react";
import { useTranslations } from "next-intl";
import { PageAlert } from "@/components/ui/PageAlert";

/** Persistent context for reimbursement-specific views and entry. It is never
 * dismissible because the category/budget treatment is essential to correctly
 * interpreting this transaction type. */
export function ReimbursementInfo({ className }: { className?: string }) {
  const t = useTranslations("addFlow");
  return (
    <PageAlert
      icon={Info}
      title={t("reimbursementHelpTitle")}
      detail={t("reimbursementHelp")}
      className={className}
    />
  );
}
