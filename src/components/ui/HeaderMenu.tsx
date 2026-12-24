"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import type { LucideIcon } from "lucide-react";
import { Popover } from "./Popover";
import { moveMenuFocus } from "@/lib/menu-focus";

const CloseMenu = createContext<() => void>(() => {});

/** Closes the menu before acting, so it is gone when a page or dialog opens. */
export function HeaderMenuItem({
  icon: Icon,
  disabled,
  onSelect,
  children,
}: {
  icon: LucideIcon;
  disabled?: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  const close = useContext(CloseMenu);
  return (
    <button
      type="button"
      role="menuitem"
      tabIndex={-1}
      disabled={disabled}
      className="ledger-switch-option w-full text-left text-label"
      onClick={() => {
        close();
        onSelect();
      }}
    >
      <Icon size={16} strokeWidth={2} aria-hidden="true" />
      {children}
    </button>
  );
}

/** A phone header button that opens a `role="menu"` beneath it. The menu is
 * portaled so the header can't clip it, moves focus in and back out, and closes
 * when the page scrolls away from its trigger. */
export function HeaderMenu({
  label,
  trigger,
  triggerClassName,
  disabled = false,
  context,
  children,
}: {
  label: string;
  trigger: ReactNode;
  triggerClassName: string;
  disabled?: boolean;
  /** Portaled content sits outside its ledger, so it restates the ledger's tokens. */
  context: "personal" | "group";
  children: ReactNode;
}) {
  const [position, setPosition] = useState<{ top: number; right: number; maxHeight: number }>();
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const id = useId();
  const open = Boolean(position);
  const dismiss = useCallback(() => setPosition(undefined), []);
  const close = useCallback(() => {
    dismiss();
    button.current?.focus();
  }, [dismiss]);

  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled)')?.focus();
    const scroll = (event: Event) => {
      if (!menu.current?.contains(event.target as Node)) dismiss();
    };
    window.addEventListener("resize", dismiss);
    document.addEventListener("scroll", scroll, true);
    return () => {
      window.removeEventListener("resize", dismiss);
      document.removeEventListener("scroll", scroll, true);
    };
  }, [open, dismiss]);

  function toggle(anchor: HTMLButtonElement) {
    if (open) return close();
    const rect = anchor.getBoundingClientRect();
    setPosition({
      top: rect.bottom + 6,
      right: Math.max(12, document.documentElement.clientWidth - rect.right),
      maxHeight: Math.max(44, window.innerHeight - rect.bottom - 18),
    });
  }

  return (
    <Popover open={open} onClose={dismiss} portalBoundary={menu} className="relative shrink-0">
      <button
        ref={button}
        type="button"
        disabled={disabled}
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={(event) => toggle(event.currentTarget)}
        className={triggerClassName}
      >
        {trigger}
      </button>
      {position &&
        createPortal(
          <div
            ref={menu}
            id={id}
            role="menu"
            aria-label={label}
            data-ledger-context={context}
            className="ledger-switch-menu fixed z-[80] w-[min(268px,calc(100vw-24px))] overflow-y-auto overscroll-contain rounded-[14px] border border-edge bg-card p-1.5 text-ink shadow-lg"
            style={position}
            onKeyDown={(event) => {
              if (event.key === "Escape" || event.key === "Tab") {
                if (event.key === "Escape") event.preventDefault();
                event.stopPropagation();
                close();
              } else moveMenuFocus(event, menu.current);
            }}
          >
            <CloseMenu.Provider value={close}>{children}</CloseMenu.Provider>
          </div>,
          document.body,
        )}
    </Popover>
  );
}
