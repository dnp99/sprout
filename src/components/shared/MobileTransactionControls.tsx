import type { ReactNode } from "react";
import { TransactionTools } from "./TransactionTools";

/** Keep the month and ledger tools in the same row beneath account identity. */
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
    <header className="mobile-transaction-header px-4">
      {monthControl}
      <TransactionTools mobile groupId={groupId} disabled={disabled} />
    </header>
  );
}
