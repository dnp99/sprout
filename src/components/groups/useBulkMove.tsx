"use client";

import { useState } from "react";
import { canMoveToGroup, moveBlock } from "@/lib/transactions/move";
import type { Transaction } from "@/lib/types";
import { useStore } from "@/state/store";
import { BulkMoveDialog } from "./BulkMoveDialog";

/** Move to group for a page's selection, shown with `BulkMoveButton`. `open` is
 *  undefined when nothing selected can move, and `blocked` then says why. Without an
 *  active group both are undefined, so the action is left out. */
export function useBulkMove(selected: Transaction[], onMoved: () => void) {
  const hasGroup = useStore((s) => s.groupList.some((group) => !group.archivedAt));
  // Kept from when it opened: the rows leave the ledger while the move is saving.
  const [moving, setMoving] = useState<{ rows: Transaction[]; skipped: number } | null>(null);
  const rows = selected.filter(canMoveToGroup);
  return {
    open:
      hasGroup && rows.length
        ? () => setMoving({ rows, skipped: selected.length - rows.length })
        : undefined,
    blocked: hasGroup ? moveBlock(selected) : undefined,
    dialog: moving && (
      <BulkMoveDialog
        {...moving}
        onClose={() => setMoving(null)}
        onMoved={() => {
          setMoving(null);
          onMoved();
        }}
      />
    ),
  };
}
