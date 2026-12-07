"use client";

import { useEffect, useRef, type RefObject } from "react";

/** A small controlled popover boundary. Every menu uses the same pointer-away
 * and Escape dismissal rules, while callers retain control of trigger and
 * placement so it fits the surrounding layout. */
export function Popover({
  open,
  onClose,
  className = "relative",
  children,
  portalBoundary,
}: {
  open: boolean;
  onClose: () => void;
  className?: string;
  children: React.ReactNode;
  portalBoundary?: RefObject<HTMLElement | null>;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const closeWhenOutside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!ref.current?.contains(target) && !portalBoundary?.current?.contains(target)) onClose();
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("pointerdown", closeWhenOutside);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeWhenOutside);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [onClose, open, portalBoundary]);

  return (
    <div ref={ref} className={`themed-popover ${className}`}>
      {children}
    </div>
  );
}
