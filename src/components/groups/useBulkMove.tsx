"use client";

import { useState } from "react";
import { canMoveToGroup } from "@/lib/transactions/move";
import type { Transaction } from "@/lib/types";
import { useStore } from "@/state/store";
import { BulkMoveDialog } from "./BulkMoveDialog";

/** Move to group for a page's selection. `open` is undefined when nothing selected
 *  can move or the person has no active group, so callers leave the action out. */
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
