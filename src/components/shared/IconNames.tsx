"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

const HOLD_MS = 450;
const LINGER_MS = 1200;
const EDGE = 8;

/** The name of an icon-only button; nothing for one that already says what it does. A
 * single character (an initial, a count) says nothing. */
function iconName(target: EventTarget | null) {
  const button =
    target instanceof Element ? target.closest("button[aria-label], a[aria-label]") : null;
  if (!button || (button.textContent ?? "").trim().length > 1) return null;
  return { button, label: button.getAttribute("aria-label")! };
}

/** Phones have no hover, so pressing and holding an icon shows its name above the finger.
 * Lifting it then does nothing: a hold asks what the button is, it doesn't press it.
 * Listening on the document covers the header and tab bar, which the screen that mounts
 * this doesn't own. */
export function IconNames() {
  const [hint, setHint] = useState<{ label: string; box: DOMRect } | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let start = { x: 0, y: 0 };
    let held = false;
    const cancel = () => clearTimeout(timer);
    const hide = () => {
      cancel();
      setHint(null);
    };
    const down = (event: PointerEvent) => {
      hide();
      held = false;
      const icon = event.pointerType === "mouse" ? null : iconName(event.target);
      if (!icon) return;
      start = { x: event.clientX, y: event.clientY };
      timer = setTimeout(() => {
        held = true;
        setHint({ label: icon.label, box: icon.button.getBoundingClientRect() });
      }, HOLD_MS);
    };
    const move = (event: PointerEvent) => {
      if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10) cancel();
    };
    const up = () => {
      cancel();
      if (!held) return;
      // Not every browser sends a click after a hold; don't swallow a later one.
      timer = setTimeout(() => {
        held = false;
        setHint(null);
      }, LINGER_MS);
    };
    const click = (event: MouseEvent) => {
      if (!held) return;
      held = false;
      event.preventDefault();
      event.stopPropagation();
    };
    // Android offers its own menu on a long press, over the name.
    const menu = (event: Event) => {
      if (held) event.preventDefault();
    };
    document.addEventListener("pointerdown", down, true);
    document.addEventListener("pointermove", move, true);
    document.addEventListener("pointerup", up, true);
    document.addEventListener("pointercancel", up, true);
    document.addEventListener("click", click, true);
    document.addEventListener("contextmenu", menu, true);
    document.addEventListener("scroll", hide, true);
    return () => {
      cancel();
      document.removeEventListener("pointerdown", down, true);
      document.removeEventListener("pointermove", move, true);
      document.removeEventListener("pointerup", up, true);
      document.removeEventListener("pointercancel", up, true);
      document.removeEventListener("click", click, true);
      document.removeEventListener("contextmenu", menu, true);
      document.removeEventListener("scroll", hide, true);
    };
  }, []);
  if (!hint) return null;
  const { box, label } = hint;
  // Near the top edge there is no room above, so it goes below.
  const above = box.top > 48;
  // Anchored to the nearer side, so a long name grows inwards and never off screen.
  const right = box.left + box.width / 2 > window.innerWidth / 2;
  return createPortal(
    <span
      aria-hidden="true"
      data-icon-name=""
      style={{
        ...(above ? { bottom: window.innerHeight - box.top + EDGE } : { top: box.bottom + EDGE }),
        ...(right
          ? { right: Math.max(EDGE, window.innerWidth - box.right) }
          : { left: Math.max(EDGE, box.left) }),
      }}
      className="pointer-events-none fixed z-[170] w-max max-w-[240px] rounded-lg bg-ink px-2.5 py-1.5 text-meta font-medium text-bg shadow-lg"
    >
      {label}
    </span>,
    document.body,
  );
}
