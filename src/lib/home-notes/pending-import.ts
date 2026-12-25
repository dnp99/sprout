import type { ImportedRow } from "./import-joke";

/** Rows of the latest import, waiting for the person to come back to Home. Kept in
 * memory only: places and amounts never go into browser storage, and a joke lost to a
 * reload costs nothing. One entry per ledger; a newer import replaces the older one. */
const pending = new Map<string, ImportedRow[]>();

/** The same name Home notes use for their history. */
export const noteLedger = (userId: string, groupId?: string) =>
  groupId ? `${userId}:${groupId}` : userId;

export function rememberImport(ledger: string, rows: readonly ImportedRow[]) {
  pending.set(
    ledger,
    rows.map(({ merchant, amountCents, occurredAt }) => ({ merchant, amountCents, occurredAt })),
  );
}
export const pendingImport = (ledger: string) => pending.get(ledger);
export const forgetImport = (ledger: string) => void pending.delete(ledger);
