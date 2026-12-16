import { EntitySymbol } from "@/components/ui/EntitySymbol";
import type { Transaction } from "@/lib/types";

/** Small badges that mark a transaction as excluded from budget (internal move)
 *  or as having had its spare change swept into a goal. Renders nothing for an
 *  ordinary transaction. Shared by the web table + mobile card. */
export function TxnTags({ txn, className = "" }: { txn: Transaction; className?: string }) {
  const group = txn.groupLink?.groupName;
  if (!txn.excludeFromBudget && !txn.roundupSwept && !group) return null;
  return (
    <span className={`inline-flex flex-none items-center gap-1 ${className}`}>
      {group && (
        // Plan 036: the member's own share of a group expense, tagged by group.
        <span
          data-group-tag=""
          title={group}
          className="max-w-[9rem] truncate rounded-full bg-primary-soft px-1.5 py-px text-[9.5px] font-medium text-primary"
        >
          {group}
        </span>
      )}
      {txn.excludeFromBudget && (
        <span className="rounded-full bg-track px-1.5 py-px text-[9.5px] font-medium text-muted">
          Excluded
        </span>
      )}
      {txn.roundupSwept && (
        // Common after a sweep — keep it to a subtle coin, not a text pill.
        <span title="Spare change swept to a goal" className="text-[11px] leading-none opacity-70">
          <EntitySymbol emoji="🪙" size={12} />
        </span>
      )}
    </span>
  );
}
