"use client";

import { useState } from "react";
import { customSplitIssue, splitFromWeights } from "@/lib/groups/custom-split";
import type { CustomSplit, GroupEntry, GroupSnapshot } from "@/lib/groups/dto";

/** Draft state for one record's own split. Shared funds, income and refunds never
 * carry one, but the draft is kept so switching Paid by back restores it. */
export function useCustomSplit(
  data: GroupSnapshot,
  existing: GroupEntry | null,
  draft: { kind: string; payerId: string; cents: number },
) {
  const [split, setSplit] = useState<CustomSplit | null>(existing?.customSplit ?? null);
  const [touched, setTouched] = useState(false);
  const active = data.members.filter((m) => m.status === "active");
  // The signed-in member leads, so "30/70" always reads as mine/theirs.
  const members = [...active].sort(
    (a, b) => Number(b.id === data.group.memberId) - Number(a.id === data.group.memberId),
  );
  const available = draft.kind === "expense" && !!draft.payerId && members.length > 1;
  const value = draft.kind === "expense" && draft.payerId ? split : null;
  const issue =
    value &&
    customSplitIssue(
      value,
      draft.cents,
      active.map((m) => m.id),
    );
  const change = (next: CustomSplit | null) => {
    setSplit(next);
    setTouched(true);
  };
  return {
    available,
    members,
    value,
    issue,
    /** A split that went stale when someone left must not block other edits. */
    blocked: !!issue && (touched || issue !== "formerMember"),
    change,
    start: (weights: { memberId: string; weight: number }[]) =>
      change(
        splitFromWeights(
          members.map((m) => ({
            memberId: m.id,
            weight: weights.find((w) => w.memberId === m.id)?.weight ?? 0,
          })),
          "percentage",
          draft.cents,
        ),
      ),
    /** Undefined leaves the stored split alone. */
    payload: touched ? value : undefined,
  };
}
