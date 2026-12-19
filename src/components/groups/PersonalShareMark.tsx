"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useTranslations } from "next-intl";
import { Wallet } from "lucide-react";
import { Popover } from "@/components/ui/Popover";

const EDGE = 8;
const MAX_WIDTH = 240;

/** Wallet icon on a group record whose share is also in the viewer's Personal
 * ledger (plan 036), with a tooltip saying so: hover or focus with a mouse or
 * keyboard, tap on touch. `inRow` is for phone rows, where the whole row is
 * already a button: a nested button would be invalid, so the icon is a plain
 * element that keeps its tap from opening the record. */
export function PersonalShareMark({ inRow = false }: { inRow?: boolean }) {
  const t = useTranslations("groupPersonal");
  const label = t("inPersonal");
  const [style, setStyle] = useState<CSSProperties | null>(null);
  const touch = useRef(false);
  const open = style !== null;
  const close = () => setStyle(null);

  // Fixed coordinates go stale as soon as the list moves.
  useEffect(() => {
    if (!open) return;
    const hide = () => setStyle(null);
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    return () => {
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
    };
  }, [open]);

  // Fixed positioning escapes the ledger's clipped rows; flip below near the top.
  const show = (target: HTMLElement) => {
    const box = target.getBoundingClientRect();
    const left = Math.max(EDGE, Math.min(box.left - 12, window.innerWidth - MAX_WIDTH - EDGE));
    setStyle(
      box.top > 120
        ? { left, bottom: window.innerHeight - box.top + EDGE, maxWidth: MAX_WIDTH }
        : { left, top: box.bottom + EDGE, maxWidth: MAX_WIDTH },
    );
  };
  const trigger = {
    "aria-label": label,
    // Invisible padding gives the 13px icon a 44px touch target.
    className:
      "relative inline-flex shrink-0 rounded-[4px] text-primary before:absolute before:-inset-4 before:content-['']",
    onPointerEnter: (event: React.PointerEvent<HTMLElement>) => {
      if (event.pointerType === "mouse") show(event.currentTarget);
    },
    onPointerLeave: (event: React.PointerEvent<HTMLElement>) => {
      if (event.pointerType === "mouse") close();
    },
    onPointerDown: (event: React.PointerEvent<HTMLElement>) => {
      touch.current = event.pointerType !== "mouse";
    },
    onClick: (event: React.MouseEvent<HTMLElement>) => {
      event.preventDefault();
      event.stopPropagation();
      if (touch.current && open) close();
      else show(event.currentTarget);
    },
  };
  const icon = <Wallet size={13} strokeWidth={2} aria-hidden />;
  return (
    <Popover open={open} onClose={close} className="inline-flex shrink-0">
      {inRow ? (
        <span role="img" {...trigger}>
          {icon}
        </span>
      ) : (
        <button
          type="button"
          {...trigger}
          onFocus={(event) => {
            // Touch focus arrives before click, which would toggle it shut again.
            if (event.currentTarget.matches(":focus-visible")) show(event.currentTarget);
          }}
          onBlur={close}
        >
          {icon}
        </button>
      )}
      {style && (
        <span
          role="tooltip"
          style={style}
          className="pointer-events-none fixed z-50 w-max rounded-lg bg-ink px-2.5 py-1.5 text-left text-meta font-medium text-bg shadow-lg"
        >
          {label}
        </span>
      )}
    </Popover>
  );
}
