"use client";
import { Fragment } from "react";
import { LedgerDayHeading, LedgerDayItem } from "@/components/shared/LedgerDayHeading";
import { GroupPurchaseRow } from "@/components/shared/GroupPurchaseRow";
import { PendingRow } from "@/components/shared/PendingRow";
import { TransactionCard } from "@/components/ui/rows";
import { TransactionRowActions } from "@/components/web/TransactionRowActions";
import type { LedgerDays } from "@/hooks/useLedgerDays";
import { useMoveToGroup } from "@/hooks/useMoveToGroup";
import { activityDayRow, isGroupItem, type ActivityRow } from "@/lib/bank-sync/activity";
import type { BankPendingItem } from "@/lib/bank-sync/dto";
import { useStore } from "@/state/store";
import { MobileRecordList } from "./MobileRecordList";

/** Stands in the list for Upcoming when only pending purchases are under it. */
const PENDING_ONLY = "pending";

/** Personal's phone records under their day headings, for Transactions and an account. */
export function MobileTransactionList({
  scope,
  rows,
  pending,
  days,
  ascending = false,
  selection,
}: {
  /** Identifies the view, so going back restores how much of it was shown. */
  scope: string;
  /** Accounts also lists what the person's groups hold. */
  rows: ActivityRow[];
  pending: BankPendingItem[];
  days: LedgerDays | null;
  ascending?: boolean;
  /** Present while picking several records, when tapping a row selects it. */
  selection?: { selected: Set<string>; onToggle: (id: string) => void };
}) {
  const moveToGroup = useMoveToGroup();
  const openTransaction = useStore((s) => s.openTransaction);
  const bulkExclude = useStore((s) => s.bulkExclude);
  const bulkDelete = useStore((s) => s.bulkDelete);
  const pendingRows = pending.map((item) => <PendingRow key={item.id} item={item} />);
  const items: (ActivityRow | typeof PENDING_ONLY)[] = days?.pendingOnly
    ? ascending
      ? [...rows, PENDING_ONLY]
      : [PENDING_ONLY, ...rows]
    : rows;
  return (
    <MobileRecordList
      key={scope}
      scope={scope}
      items={items}
      renderItem={(txn) =>
        txn === PENDING_ONLY ? (
          <Fragment key={txn}>
            <LedgerDayHeading heading={days!.pendingOnly!} days={days!} />
            {days!.upcomingOpen && pendingRows}
          </Fragment>
        ) : (
          <LedgerDayItem
            key={txn.id}
            id={txn.id}
            date={activityDayRow(txn).date}
            days={days}
            pending={pendingRows}
          >
            {(showDate) =>
              isGroupItem(txn) ? (
                <GroupPurchaseRow item={txn} showDate={showDate} />
              ) : (
                <TransactionCard
                  txn={txn}
                  showDate={showDate}
                  actions={
                    <TransactionRowActions
                      txn={txn}
                      excluded={!!txn.excludeFromBudget}
                      onEdit={() => openTransaction(txn.id)}
                      onMove={moveToGroup(txn)}
                      onExclude={async () => {
                        await bulkExclude([txn.id]);
                      }}
                      onDelete={async () => {
                        await bulkDelete([txn.id]);
                      }}
                    />
                  }
                  selectable={!!selection}
                  selected={selection?.selected.has(txn.id)}
                  onToggle={() => selection?.onToggle(txn.id)}
                  onClick={() => openTransaction(txn.id)}
                />
              )
            }
          </LedgerDayItem>
        )
      }
    />
  );
}
