import type { ReactNode } from "react";
import { PhoneLedgerActionsSlot } from "./PhoneLedgerActions";
import { TransactionTools } from "./TransactionTools";

/** One row beneath account identity: the month, what narrows the list (search and
 * filters), then the ledger's occasional tools. */
export function MobileTransactionControls({
  monthControl,
  groupId,
  disabled,
}: {
  monthControl: ReactNode;
  groupId?: string;
  disabled?: boolean;
}) {
  return (
    <header data-ledger-controls className="mobile-transaction-header px-4">
      {monthControl}
      <div className="flex shrink-0 items-center gap-1">
        <PhoneLedgerActionsSlot />
        <TransactionTools mobile groupId={groupId} disabled={disabled} />
      </div>
    </header>
  );
}
