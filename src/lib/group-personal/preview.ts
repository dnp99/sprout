import type { CustomSplit, GroupEntry, GroupSnapshot } from "@/lib/groups/dto";
import { memberShareBasis, type ShareBasis } from "./share";

export type ShareDraft = {
  kind: string;
  /** Positive cents as typed in the modal. */
  cents: number;
  categoryId: string | null;
  payerId: string | null;
  occurredOn: string;
  merchant: string;
  customSplit?: CustomSplit | null;
};

const DRAFT_ID = "__draft__";
const ledgerOf = (data: GroupSnapshot) => data.reportEntries ?? data.entries;

/** Modal preview of the signed-in member's share for an expense draft, using
 * the same rules the server applies on save (saved split first, else estimate). */
export function previewExpenseShare(
  data: GroupSnapshot,
  draft: ShareDraft,
  existing: GroupEntry | null,
): ShareBasis | null {
  if (draft.kind !== "expense" || draft.cents <= 0) return null;
  const base: GroupEntry = existing ?? {
    id: DRAFT_ID,
    authorId: data.group.memberId,
    refundOf: null,
    settlement: true,
    splitMethod: "equal",
    version: 0,
    voidedAt: null,
    shares: [],
    note: "",
    kind: "expense",
    amountCents: 0,
    categoryId: null,
    payerId: null,
    merchant: "",
    occurredOn: draft.occurredOn,
  };
  const entry: GroupEntry = {
    ...base,
    amountCents: -draft.cents,
    categoryId: draft.categoryId,
    payerId: draft.payerId,
    occurredOn: draft.occurredOn,
    merchant: draft.merchant,
    ...(draft.customSplit !== undefined && { customSplit: draft.customSplit }),
  };
  const others = ledgerOf(data).filter((e) => e.id !== entry.id);
  return memberShareBasis(data, [...others, entry], entry.id, data.group.memberId);
}

/** How much a refund draft lowers the member's linked copy of its original.
 * Null when the original isn't in the member's Personal ledger. */
export function previewRefundEffect(
  data: GroupSnapshot,
  original: GroupEntry,
  refundCents: number,
  existingRefund: GroupEntry | null,
): number | null {
  if (!data.personal?.linkedEntryIds.includes(original.id) || refundCents <= 0) return null;
  const ledger = ledgerOf(data).filter((e) => e.id !== existingRefund?.id);
  const me = data.group.memberId;
  const before = memberShareBasis(data, ledger, original.id, me);
  const refund: GroupEntry = {
    ...(existingRefund ?? original),
    id: existingRefund?.id ?? DRAFT_ID,
    kind: "refund",
    refundOf: original.id,
    amountCents: refundCents,
    occurredOn: existingRefund?.occurredOn ?? original.occurredOn,
    splitResult: null,
    shares: [],
  };
  const after = memberShareBasis(data, [...ledger, refund], original.id, me);
  if (!before || !after) return null;
  return after.refundShareCents - before.refundShareCents;
}
