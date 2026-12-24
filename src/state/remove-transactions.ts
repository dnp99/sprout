import type { StoreApi } from "zustand/vanilla";
import type { Transaction } from "@/lib/types";
import type { AppStore } from "./types";

/** Put removed rows back where they were, keeping rows that arrived meanwhile. */
export function restoreRows(before: Transaction[], now: Transaction[], ids: ReadonlySet<string>) {
  const present = new Map(now.map((row) => [row.id, row]));
  const known = new Set(before.map((row) => row.id));
  return [
    ...now.filter((row) => !known.has(row.id)),
    ...before.flatMap((row) => {
      const current = present.get(row.id) ?? (ids.has(row.id) ? row : undefined);
      return current ? [current] : [];
    }),
  ];
}

/** Deletes feel instant: rows leave the screen first and the caller's promise
 * settles with the server's answer, not with the reload after it. `deleted` is
 * shared with the loaders, so a response that was already on its way can't bring
 * a row back. A failed request returns the rows and rejects. */
export function createTransactionRemover(
  set: StoreApi<AppStore>["setState"],
  get: () => AppStore,
  load: () => Promise<unknown>,
  deleted: Set<string>,
) {
  return async <T>(ids: string[], request: () => Promise<T>): Promise<T> => {
    const { transactions: before, user } = get();
    const removing = new Set(ids);
    ids.forEach((id) => deleted.add(id));
    set((prev) => ({ transactions: prev.transactions.filter((row) => !removing.has(row.id)) }));
    try {
      const result = await request();
      void load();
      return result;
    } catch (error) {
      ids.forEach((id) => deleted.delete(id));
      // Never hand one account's rows to another that signed in meanwhile.
      if (get().user.id === user.id && get().flowStep === "done")
        set((prev) => ({ transactions: restoreRows(before, prev.transactions, removing) }));
      throw error;
    }
  };
}
