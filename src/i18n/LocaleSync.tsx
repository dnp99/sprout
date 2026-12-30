"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useStore } from "@/state/store";
import type { AppLocale, LocalePref } from "@/lib/locale";

/** Keeps the store's language and the server's in step, both ways. The initial values are
 *  seeded into the store at creation (StoreProvider props). When the preference changes, in
 *  Settings or because the account loaded with another one, the cookie is already written, so
 *  a refresh renders everything again in that language and brings fresh props, which land in
 *  the (persistent) client store. */
export function LocaleSync({ pref, locale }: { pref: LocalePref; locale: AppLocale }) {
  const set = useStore((s) => s.set);
  const chosen = useStore((s) => s.localePref);
  const router = useRouter();
  const seen = useRef(chosen);
  useEffect(() => {
    set({ localePref: pref, locale });
  }, [pref, locale, set]);
  useEffect(() => {
    if (seen.current === chosen) return;
    seen.current = chosen;
    router.refresh();
  }, [chosen, router]);
  return null;
}
