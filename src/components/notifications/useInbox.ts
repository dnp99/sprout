"use client";
import { useCallback } from "react";
import { useVisitData } from "@/hooks/useVisitData";
import { fetchInbox, updateInboxReq } from "@/lib/inbox/client";
import type { InboxItem } from "@/lib/inbox/dto";
import { useStore } from "@/state/store";

/** Counts requests and changes, so an answer that was already on its way when the person
 *  read or cleared the bell cannot bring the old state back. */
let turn = 0;

/** The bell's items, asked for now and whenever the person returns to the app. `shown` is
 *  false in the hidden one of the phone and desktop layouts, which must not ask. */
export function useInbox(shown: boolean) {
  const userId = useStore((s) => s.user?.id);
  const locale = useStore((s) => s.locale);
  const set = useStore((s) => s.set);
  const saved = useStore((s) => s.inbox);
  const items = saved && saved.userId === userId ? saved.items : null;

  const reload = useCallback(async (): Promise<InboxItem[]> => {
    if (!userId) return [];
    const mine = ++turn;
    const next = await fetchInbox(locale);
    if (mine === turn) set({ inbox: { userId, items: next } });
    return next;
  }, [userId, locale, set]);
  useVisitData(reload, shown && userId ? userId : null);

  /** Mark what was shown as read. If saving fails, it is simply unread again next time. */
  const markRead = useCallback(
    (seen: InboxItem[]) => {
      if (!userId || !seen.some((item) => item.unread)) return;
      turn++;
      set({ inbox: { userId, items: seen.map((item) => ({ ...item, unread: false })) } });
      void updateInboxReq({ type: "read", through: seen[0].at }).catch(() => {});
    },
    [userId, set],
  );

  const clear = useCallback(
    async (seen: InboxItem[]) => {
      if (!userId || !seen.length) return;
      await updateInboxReq({ type: "clear", through: seen[0].at });
      turn++;
      set({ inbox: { userId, items: [] } });
    },
    [userId, set],
  );

  return { items, reload, markRead, clear };
}
