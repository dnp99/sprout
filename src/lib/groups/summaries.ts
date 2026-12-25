import { getDb } from "@/db";
import { balances, monthlySummary } from "./accounting";
import { groupContext, ledger } from "./context";
import type { GroupSummary } from "./dto";
import { listGroupMembers } from "./members";
import { listGroups } from "./repository";
import { calculatedEntries } from "./split";
import { GroupError } from "./validation";

/** What each card on the Groups page shows, from the same calculations as the
 * group's own pages, so the two can't disagree. Kept out of `listGroups` because
 * the ledger switcher reloads that list on every open and needs only names. */
export async function groupSummaries(userId: string, month: string): Promise<GroupSummary[]> {
  const summaries: GroupSummary[] = [];
  // One at a time: each group reads its whole ledger under its own lock.
  for (const { id } of await listGroups(userId)) {
    try {
      summaries.push(
        await getDb().transaction(async (tx) => {
          const { actor } = await groupContext(tx, userId, id);
          const members = await listGroupMembers(tx, id);
          const { entries, repayments } = await ledger(tx, id);
          return {
            id,
            members: members
              .filter((member) => member.status === "active")
              .map(({ id, name, role, status, userId }) => ({ id, name, role, status, userId })),
            spendingCents: monthlySummary(entries, month, actor.id).spendingCents,
            balanceCents: balances(calculatedEntries(entries), repayments)[actor.id] ?? 0,
          };
        }),
      );
    } catch (error) {
      // Access can end between the list and this read; the other groups still count.
      if (!(error instanceof GroupError && error.status === 404)) throw error;
    }
  }
  return summaries;
}
