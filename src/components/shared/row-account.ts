"use client";
import { createContext, useContext } from "react";

/** Account names by id, where a list mixes several bank accounts. Its rows then say which
 *  one each belongs to; elsewhere the bank badge is enough. */
export const RowAccounts = createContext<ReadonlyMap<string, string> | null>(null);

/** A row's second line: its account, when the list names them, before its note. */
export function useRowNote(accountId: string | null | undefined, note?: string | null) {
  const name = useContext(RowAccounts)?.get(accountId ?? "");
  return [name, note].filter(Boolean).join(" · ");
}
