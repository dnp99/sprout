"use client";
import { EntitySymbol } from "@/components/ui/EntitySymbol";
import { resolveTransactionIcon } from "@/lib/user/preferences";
import { useStore } from "@/state/store";
import { MerchantMark } from "./MerchantMark";

/** What a transaction row opens with, in both ledgers: the store's logo or the category's
 *  icon, as chosen in Appearance. */
export function TransactionIcon({
  merchant,
  emoji,
  desktop = false,
}: {
  merchant: string;
  emoji: string;
  desktop?: boolean;
}) {
  const icon = useStore((s) => resolveTransactionIcon(s.user?.transactionIcon, desktop));
  if (icon === "store") return <MerchantMark name={merchant} />;
  if (!desktop) return <EntitySymbol emoji={emoji} />;
  // As wide as a logo, so names line up with bank rows, which are not records.
  return (
    <span className="flex h-8 w-8 flex-none items-center justify-center">
      <EntitySymbol emoji={emoji} />
    </span>
  );
}
