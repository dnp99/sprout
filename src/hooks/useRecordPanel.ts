"use client";
import { useCallback, useState } from "react";
import { useSidebarCollapsed } from "@/components/shared/useSidebarCollapsed";
import { ROOM_WITHOUT_SIDEBAR } from "./useTransactionPanels";
import { useDesktop } from "./useDesktop";

/** Whether a record can open beside the desktop list and leave the list readable.
 * Narrower windows open it in a dialog instead. */
export function useRecordPanelRoom() {
  const desktop = useDesktop();
  const laptop = useDesktop(ROOM_WITHOUT_SIDEBAR);
  const { collapsed } = useSidebarCollapsed();
  return laptop || (desktop && collapsed);
}

/** The record open beside the list. A draft holds its record in place: opening another
 * one, or closing, waits for an answer, and a refresh behind it changes nothing. */
export function useOpenRecord<T extends { id: string }>({
  openId,
  find,
  onOpen,
}: {
  openId: string | null;
  find: (id: string) => T | undefined;
  onOpen: (id: string | null) => void;
}) {
  // Set exactly while the shown record has unsaved changes.
  const [held, setHeld] = useState<T | null>(null);
  const shown = held ?? (openId ? find(openId) : undefined) ?? null;
  return {
    record: shown,
    /** For the form: whether it now differs from the record. */
    setDirty: useCallback((dirty: boolean) => setHeld(dirty ? shown : null), [shown]),
    /** Another record, or none, was asked for while the draft is unsaved. */
    leaving: !!held && held.id !== openId,
    discard: () => setHeld(null),
    keep: () => held && onOpen(held.id),
  };
}

/** The records before and after the open one. When a saved change takes it out of the
 * list, as categorizing does under Uncategorized, its old place decides what is next. */
export function useRecordSteps(ids: readonly string[], currentId: string | null) {
  const index = currentId ? ids.indexOf(currentId) : -1;
  const [last, setLast] = useState<{ id: string; index: number } | null>(null);
  if (currentId && index >= 0 && (last?.id !== currentId || last.index !== index))
    setLast({ id: currentId, index });
  if (index >= 0) return { previous: ids[index - 1], next: ids[index + 1] };
  // Found by search and never in this list: there is no before or after.
  if (!last || last.id !== currentId) return { previous: undefined, next: undefined };
  return { previous: ids[last.index - 1], next: ids[last.index] };
}
