import type { TxnKind } from "@/lib/import/types";
import { occurredAtInputValue } from "@/lib/transactions/occurredAt";

/** Fields of a Personal copy that always mirror the group record. */
export type LockedField = "amountCents" | "occurredAt" | "kind";

/**
 * Which group-owned fields an edit to a linked Personal copy would change.
 * The amount is the member's share and the date is the group record's date, so
 * both stay read-only in Personal; the kind is locked too because flipping an
 * expense to income would flip the share's sign. Category, merchant, note,
 * business and "exclude from budget" stay the member's own choices.
 */
export function lockedFieldChanges(
  before: { amountCents: number; occurredAt: Date; kind: string },
  after: { amountCents: number; occurredAt?: string; kind: TxnKind },
): LockedField[] {
  const changed: LockedField[] = [];
  if (after.amountCents !== before.amountCents) changed.push("amountCents");
  // Compared by calendar day: the edit form sends a bare date, which the server
  // normalizes to noon, so the same day must not count as a change.
  if (
    after.occurredAt !== undefined &&
    occurredAtInputValue(after.occurredAt) !== occurredAtInputValue(before.occurredAt)
  )
    changed.push("occurredAt");
  if (after.kind !== before.kind) changed.push("kind");
  return changed;
}

/** Thrown when an edit tries to change a group-owned field of a linked copy. */
export class LockedGroupShareError extends Error {
  constructor(readonly fields: LockedField[]) {
    super("This share's amount, date and type come from the group record.");
    this.name = "LockedGroupShareError";
  }
}
