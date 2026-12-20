import { eq } from "drizzle-orm";
import { groupEntrySplits, groupEntrySplitValues } from "@/db/schema";
import type { GroupTx } from "./context";
import { customSplitIssue, type CustomSplitIssue } from "./custom-split";
import type { CustomSplit, GroupEntry } from "./dto";
import { GroupError, type EntryInput } from "./validation";

const messages: Record<CustomSplitIssue, string> = {
  total: "Percentages must total 100%.",
  amountMismatch: "Split amounts must add up to the expense.",
  formerMember: "Choose current members for the custom split.",
  empty: "Give at least one member a share.",
};

/** The split a save should leave behind. An untouched split naming someone who
 * has since left is kept, so unrelated edits still work; Split & settle asks for
 * the correction. Its dollar amounts must always match the new total, though. */
export function resolveCustomSplit(
  input: Pick<EntryInput, "kind" | "payerId" | "amountCents" | "customSplit">,
  old: GroupEntry | undefined,
  activeIds: string[],
): CustomSplit | null {
  const next = input.customSplit === undefined ? (old?.customSplit ?? null) : input.customSplit;
  if (!next) return null;
  if (input.kind !== "expense" || !input.payerId) {
    // Moving an expense to shared funds ends its debt, and its own split with it.
    if (input.customSplit === undefined) return null;
    throw new GroupError("Only expenses paid by a member can have a custom split.");
  }
  const issue = customSplitIssue(next, input.amountCents, activeIds);
  const untouched = input.customSplit === undefined;
  if (issue && !(untouched && issue === "formerMember")) throw new GroupError(messages[issue]);
  if (!untouched && next.values.some((v) => !activeIds.includes(v.memberId)))
    throw new GroupError(messages.formerMember);
  return next;
}

/** Runs in the entry's own transaction, so a record never exists half-split. */
export async function saveCustomSplit(
  tx: GroupTx,
  groupId: string,
  entryId: string,
  split: CustomSplit | null,
) {
  await tx.delete(groupEntrySplits).where(eq(groupEntrySplits.entryId, entryId));
  if (!split) return;
  await tx.insert(groupEntrySplits).values({ entryId, groupId, method: split.method });
  await tx.insert(groupEntrySplitValues).values(split.values.map((v) => ({ ...v, entryId })));
}
