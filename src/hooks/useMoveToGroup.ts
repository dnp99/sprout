"use client";

import { canMoveToGroup } from "@/lib/transactions/move";
import type { Transaction } from "@/lib/types";
import { useStore } from "@/state/store";

/** Gives each purchase its Move to group action. Undefined when the row can't move or
 *  the person has no active group, so callers leave the action out. */
export function useMoveToGroup(): (txn: Transaction) => (() => void) | undefined {
  const hasGroup = useStore((s) => s.groupList.some((group) => !group.archivedAt));
  const set = useStore((s) => s.set);
  return (txn) => (hasGroup && canMoveToGroup(txn) ? () => set({ groupMoveTxn: txn }) : undefined);
}
