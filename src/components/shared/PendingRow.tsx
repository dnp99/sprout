"use client";
import { Clock } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import type { BankPendingItem } from "@/lib/bank-sync/dto";
import { BankItemRow } from "./BankItemRow";

/** A purchase the bank has not posted, under Upcoming. */
export function PendingRow({
  item,
  desktop,
  selecting,
}: {
  item: BankPendingItem;
  desktop?: boolean;
  selecting?: boolean;
}) {
  const t = useTranslations("txns");
  const fmt = useFormatters();
  const noon = `${item.occurredOn}T12:00:00Z`;
  return (
    <BankItemRow
      item={item}
      desktop={desktop}
      selecting={selecting}
      icon={<Clock size={desktop ? 17 : 18} strokeWidth={2} aria-hidden="true" />}
      label={t("pending")}
      date={desktop ? fmt.txnSearchDate(noon) : fmt.txnDate(noon)}
    />
  );
}
