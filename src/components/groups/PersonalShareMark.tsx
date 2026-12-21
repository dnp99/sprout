"use client";

import { useTranslations } from "next-intl";
import { Wallet } from "lucide-react";
import { InfoTip } from "@/components/ui/InfoTip";

/** Wallet icon on a group record whose share is also in the viewer's Personal
 * ledger (plan 036), with a tooltip saying so. `inRow` is for phone rows, where
 * the whole row is already a button. */
export function PersonalShareMark({ inRow = false }: { inRow?: boolean }) {
  const t = useTranslations("groupPersonal");
  return (
    <InfoTip
      label={t("inPersonal")}
      inRow={inRow}
      icon={<Wallet size={13} strokeWidth={2} aria-hidden />}
    />
  );
}
