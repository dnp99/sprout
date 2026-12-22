import type { DayRow } from "@/lib/transactions/day-groups";
import type { GroupEntry } from "./dto";

/** A group record as a day-heading row. Refunds reduce spending; only expenses,
 * refunds and income count, matching the totals above the list. */
export function groupDayRow(entry: GroupEntry): DayRow {
  const spending = entry.kind === "expense" || entry.kind === "refund";
  return {
    id: entry.id,
    date: entry.occurredOn,
    spentCents: spending ? 0 - entry.amountCents : 0,
    incomeCents: entry.kind === "income" ? entry.amountCents : 0,
  };
}
