"use client";

import { useEffect, useRef, useState } from "react";
import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMobileNavHeight } from "@/hooks/useMobileNavHeight";

const TOP = 24;
/** Ignore finger jitter and iOS rubber-banding. */
const STEP = 8;

/** On phones the button steps aside while scrolling down, so it doesn't sit on
 * amounts and row menus. Scrolling up, reaching either end or focusing it brings
 * it back. CSS limits the effect to the phone shell. */
function useHiddenOnScroll() {
  const marker = useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const scroller = marker.current?.closest<HTMLElement>("[data-mobile-scroll]");
    if (!scroller) return;
    let last = scroller.scrollTop;
    const update = () => {
      const top = scroller.scrollTop;
      const end = scroller.scrollHeight - scroller.clientHeight - top <= TOP;
      if (top <= TOP || end) setHidden(false);
      else if (Math.abs(top - last) < STEP) return;
      else setHidden(top > last);
      last = top;
    };
    scroller.addEventListener("scroll", update, { passive: true });
    return () => scroller.removeEventListener("scroll", update);
  }, []);
  return { marker, hidden, show: () => setHidden(false) };
}

/** The floating action remains reachable even at the top. It opens
 * the existing ledger composer and retains the palette's calendar button shape. */
export function ScrollRecordAction({
  onClick,
  disabled = false,
}: {
  onClick: () => void;
  disabled?: boolean;
}) {
  const t = useTranslations("nav");
  const dockRef = useMobileNavHeight("--mobile-record-action-height");
  const { marker, hidden, show } = useHiddenOnScroll();
  return (
    <>
      <div ref={marker} hidden />
      {/* Phone Transactions: rows fade out beneath the button instead of leaving
          a half-covered menu that can't be tapped (mobile-transactions.css). */}
      <div aria-hidden="true" className="record-action-fade" data-scroll-hidden={hidden} />
      <div
        ref={dockRef}
        data-scroll-hidden={hidden}
        className="record-action-dock pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-app justify-end px-4 lg:bottom-6 lg:left-auto lg:right-6 lg:mx-0 lg:max-w-none"
      >
        <button
          type="button"
          aria-label={t("addRecord")}
          title={t("addRecord")}
          onClick={onClick}
          onFocus={show}
          disabled={disabled}
          className="calendar-add record-floating-action pointer-events-auto shadow-lg disabled:opacity-40"
        >
          <Plus size={20} strokeWidth={2} />
        </button>
      </div>
    </>
  );
}

/** A toolbar entry point avoids covering record menus on transaction pages. */
export function InlineRecordAction({
  onClick,
  disabled = false,
}: {
  onClick: () => void;
  disabled?: boolean;
}) {
  const t = useTranslations("nav");
  return (
    <button
      type="button"
      aria-label={t("addRecord")}
      title={t("addRecord")}
      onClick={onClick}
      disabled={disabled}
      className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-[10px] bg-primary text-onprimary disabled:opacity-40"
    >
      <Plus size={18} strokeWidth={2} />
    </button>
  );
}
