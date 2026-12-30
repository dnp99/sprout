"use client";

import { useRef } from "react";
import { useModalFocus } from "@/hooks/useModalFocus";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";

/** A centered modal (web) with a scrim that closes on backdrop click. */
export function Modal({
  onClose,
  title,
  label = typeof title === "string" ? title : undefined,
  titleAccessory,
  subtitle,
  children,
  width = 400,
  fixed = true,
  className = "",
  mobileFullScreen = false,
  headerAction,
  headerAfter,
  footer,
}: {
  onClose: () => void;
  title: React.ReactNode;
  /** The dialog's name when its title is more than text, such as tabs. */
  label?: string;
  /** Rendered inline beside the title (e.g. a context switcher on desktop). */
  titleAccessory?: React.ReactNode;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  width?: number | string;
  /** Optional dialog-specific responsive geometry, without a second modal shell. */
  className?: string;
  mobileFullScreen?: boolean;
  headerAction?: React.ReactNode;
  headerAfter?: React.ReactNode;
  /** Actions that stay visible below the scrolling content. */
  footer?: React.ReactNode;
  /** Long import workspaces need a viewport overlay, independent of page scroll. */
  fixed?: boolean;
}) {
  const t = useTranslations("mobile");
  const ref = useRef<HTMLDivElement>(null);
  useModalFocus(ref, onClose);
  return (
    <div
      // The shared veil keeps lightweight editors visually consistent with
      // confirmation dialogs while preserving the page context underneath.
      className={`modal-backdrop ${mobileFullScreen ? "modal-fullscreen-mobile" : ""} ${fixed ? "fixed inset-x-0" : "absolute inset-0"} z-[80] flex items-center justify-center`}
      style={{
        ...(fixed
          ? { top: "var(--app-viewport-top, 0px)", height: "var(--app-viewport-height, 100dvh)" }
          : {}),
        paddingTop: "max(1rem, env(safe-area-inset-top))",
        paddingBottom: "max(1rem, env(safe-area-inset-bottom))",
        paddingLeft: "max(1rem, env(safe-area-inset-left))",
        paddingRight: "max(1rem, env(safe-area-inset-right))",
      }}
      onClick={onClose}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        // Cap the height and scroll internally so tall content (e.g. the
        // category icon/color picker) stays usable on short viewports.
        className={`flex max-h-[calc(var(--app-viewport-height,100dvh)-max(1rem,env(safe-area-inset-top))-max(1rem,env(safe-area-inset-bottom)))] min-h-0 w-full flex-col overflow-hidden rounded-[16px] border border-edge bg-card shadow-2xl ${className}`}
        style={{ maxWidth: width }}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="modal-header flex shrink-0 items-center justify-between bg-track px-6 py-3">
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-3">
              <div className="text-[17px] font-bold text-ink">{title}</div>
              {titleAccessory}
            </div>
            {subtitle && (
              <div className="mt-0.5 text-[12px] font-medium text-muted">{subtitle}</div>
            )}
          </div>
          {headerAction}
          <button
            type="button"
            onClick={onClose}
            aria-label={t("close")}
            className="-mr-2.5 flex h-11 w-11 flex-none items-center justify-center rounded-lg text-muted transition hover:bg-card hover:text-ink"
          >
            <X size={18} strokeWidth={2} />
          </button>
        </header>
        {headerAfter}
        <div className="modal-body no-scrollbar min-h-0 overflow-y-auto overscroll-contain px-6 pb-6 pt-4">
          {children}
        </div>
        {footer && <footer className="modal-footer shrink-0 bg-card px-6 py-3">{footer}</footer>}
      </div>
    </div>
  );
}
