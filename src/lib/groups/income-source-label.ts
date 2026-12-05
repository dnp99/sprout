import type { GroupEntry, GroupSnapshot } from "./dto";

/** Historical income without an explicit source stays unassigned. */
export function groupIncomeSourceName(
  data: Pick<GroupSnapshot, "incomeSources">,
  entry: GroupEntry,
) {
  return data.incomeSources?.find((source) => source.id === entry.incomeSourceId)?.name;
}
