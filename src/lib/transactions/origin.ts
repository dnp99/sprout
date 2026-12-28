import type { BankSyncStatus } from "@/lib/bank-sync/dto";

/**
 * Where a Personal record came from, as one filter value: "all", "bank" (any), "manual",
 * `bank:<connection id>` or `account:<account id>`. "manual" is everything no bank
 * reported: typed, spoken, imported, or a share of a group expense.
 */
export type RecordOrigin = string;
export const ANY_ORIGIN: RecordOrigin = "all";
export const bankOrigin = (id: string): RecordOrigin => `bank:${id}`;
export const accountOrigin = (id: string): RecordOrigin => `account:${id}`;

/** Takes the record's bank account, or null when it has none. */
export type OriginMatch = (accountId: string | null) => boolean;

/** Undefined when nothing is filtered out. A bank disconnected since matches nothing,
 *  because showing everything instead would look like an answer. */
export function originMatch(
  origin: RecordOrigin,
  status: BankSyncStatus | null,
): OriginMatch | undefined {
  if (origin === ANY_ORIGIN) return undefined;
  if (origin === "manual") return (id) => id === null;
  if (origin === "bank") return (id) => id !== null;
  const ids = new Set(
    (status?.connections ?? [])
      .filter((bank) => bankOrigin(bank.id) === origin)
      .flatMap((bank) => bank.accounts.map((account) => account.id)),
  );
  return (id) => id !== null && (ids.has(id) || accountOrigin(id) === origin);
}
