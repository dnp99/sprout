import type { GroupSnapshot } from "./dto";

/** The snapshot without records whose deletion is under way. Balances and budget
 * totals stay as the server computed them until the refresh that follows. */
export function withoutEntries(data: GroupSnapshot, hidden: readonly string[]): GroupSnapshot {
  const gone = new Set(hidden);
  const removed = (data.reportEntries ?? data.entries).filter((entry) => gone.has(entry.id));
  if (!removed.length) return data;
  return {
    ...data,
    entries: data.entries.filter((entry) => !gone.has(entry.id)),
    ...(data.reportEntries && {
      reportEntries: data.reportEntries.filter((entry) => !gone.has(entry.id)),
    }),
    totalEntries: data.totalEntries - removed.length,
  };
}
