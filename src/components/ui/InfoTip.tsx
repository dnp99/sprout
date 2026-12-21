"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Popover } from "@/components/ui/Popover";

const EDGE = 8;
const MAX_WIDTH = 240;

/** A small icon that explains itself in a tooltip: hover or focus with a mouse
 * or keyboard, tap on touch. Fixed positioning escapes clipped rows and dialog
 * scroll areas. `inRow` is for places that are already a button (phone rows):
 * a nested button would be invalid, so the icon is a plain element that keeps
 * its tap from activating the row. */
export function InfoTip({
  label,
  icon,
  inRow = false,
}: {
  label: string;
  icon: ReactNode;
  inRow?: boolean;
}) {
  // The trigger's box when open. The tooltip is placed against it once its own
  // height is known (see the layout effect), so long text never runs off screen.
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const tip = useRef<HTMLSpanElement>(null);
  const touch = useRef(false);
  const open = anchor !== null;
  const close = () => setAnchor(null);

  // Fixed coordinates go stale as soon as the list moves.
  useEffect(() => {
    if (!open) return;
    const hide = () => setAnchor(null);
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    return () => {
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
    };
  }, [open]);

  // Above the icon when it fits, else below; if neither side fits, the roomier
  // side, kept inside the viewport. Measured before paint, so it never flickers.
  useLayoutEffect(() => {
    const node = tip.current;
    if (!anchor || !node) return;
    const height = node.offsetHeight;
    const above = anchor.top - EDGE - height;
    const below = anchor.bottom + EDGE;
    const fitsAbove = above >= EDGE;
    const fitsBelow = below + height <= window.innerHeight - EDGE;
    const preferAbove =
      fitsAbove || (!fitsBelow && anchor.top > window.innerHeight - anchor.bottom);
    const top = preferAbove
      ? Math.max(EDGE, above)
      : Math.min(below, Math.max(EDGE, window.innerHeight - EDGE - height));
    node.style.top = `${top}px`;
    node.style.visibility = "visible";
  }, [anchor]);

  const show = (target: HTMLElement) => setAnchor(target.getBoundingClientRect());
  const left = anchor
    ? Math.max(EDGE, Math.min(anchor.left - 12, window.innerWidth - MAX_WIDTH - EDGE))
    : 0;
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
      {anchor && (
        // Fixed positioning escapes clipped rows and dialog scroll areas.
        <span
          ref={tip}
          role="tooltip"
          style={{ left, top: 0, maxWidth: MAX_WIDTH, visibility: "hidden" }}
          className="pointer-events-none fixed z-50 w-max rounded-lg bg-ink px-2.5 py-1.5 text-left text-meta font-medium text-bg shadow-lg"
        >
          {label}
        </span>
      )}
    </Popover>
  );
}
