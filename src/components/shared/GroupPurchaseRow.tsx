"use client";
import { GroupEmoji } from "@/components/ui/LedgerEmoji";
import { useFormatters } from "@/i18n/useFormatters";
import type { BankGroupItem } from "@/lib/bank-sync/dto";
import { splitGroupName } from "@/lib/groups/group-name";
import { BankItemRow } from "./BankItemRow";

/** On Accounts, a purchase that one of the person's groups holds instead of Personal. */
export function GroupPurchaseRow({
  item,
  desktop,
  showDate,
}: {
  item: BankGroupItem;
  desktop?: boolean;
  /** No day heading states it. */
  showDate: boolean;
}) {
  const fmt = useFormatters();
  const noon = `${item.occurredOn}T12:00:00Z`;
  return (
    <BankItemRow
      item={item}
      desktop={desktop}
      icon={<GroupEmoji name={item.groupName} size={18} />}
      label={splitGroupName(item.groupName).label}
      date={showDate ? (desktop ? fmt.txnSearchDate(noon) : fmt.txnDate(noon)) : undefined}
    />
  );
}
