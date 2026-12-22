"use client";

import { useEffect, useRef, useState } from "react";

const TOP = 24;
/** Ignore finger jitter and iOS rubber-banding. */
const STEP = 8;

/** True while a phone page is being read downwards; false after scrolling up
 * and at either end. The Add button and the bottom bar share it so they always
 * change together. Attach `marker` to any element in the ledger shell. `page`
 * starts afresh on another screen, so a restored offset isn't read as a scroll. */
export function useScrollingDown<T extends HTMLElement>(page?: string | null) {
  const marker = useRef<T>(null);
  const [down, setDown] = useState(false);
  useEffect(() => {
    const scroller =
      marker.current?.closest<HTMLElement>("[data-mobile-scroll]") ??
      marker.current
        ?.closest("[data-ledger-context]")
        ?.querySelector<HTMLElement>("[data-mobile-scroll]");
    if (!scroller) return;
    let last = scroller.scrollTop;
    const update = () => {
      const top = scroller.scrollTop;
      const end = scroller.scrollHeight - scroller.clientHeight - top <= TOP;
      if (top <= TOP || end) setDown(false);
      else if (Math.abs(top - last) < STEP) return;
      else setDown(top > last);
      last = top;
    };
    scroller.addEventListener("scroll", update, { passive: true });
    return () => {
      scroller.removeEventListener("scroll", update);
      setDown(false);
    };
  }, [page]);
  return { marker, down, reset: () => setDown(false) };
}
