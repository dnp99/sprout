"use client";
import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { useDesktop } from "@/hooks/useDesktop";
import { FilterDialogHeader } from "./FilterDialogHeader";
import { useModalFocus } from "@/hooks/useModalFocus";

/** Room for the editor's two columns; the desktop layout starts at 1024px. */
const desktopWidth = 640;

/** Reuses the app's modal focus/scroll/back boundary. Select portals target the
 * dialog itself, so nested choices belong to its outside-click boundary. */
export function TransactionFilterOverlay({
  anchor,
  onClose,
  children,
}: {
  anchor: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  children: ReactNode;
}) {
  const t = useTranslations("txns");
  const desktop = useDesktop();
  const ref = useRef<HTMLDivElement>(null);
  const [geometry, setGeometry] = useState({ left: 12, top: 12, maxHeight: 600 });
  useModalFocus(ref, onClose, !desktop);
  useLayoutEffect(() => {
    const position = () => {
      const rect = anchor.current?.getBoundingClientRect();
      if (!rect) return;
      const top = Math.min(rect.bottom + 8, Math.max(12, window.innerHeight - 320));
      setGeometry({
        left: Math.max(
          12,
          Math.min(rect.right - desktopWidth, window.innerWidth - desktopWidth - 12),
        ),
        top,
        maxHeight: Math.max(180, window.innerHeight - top - 12),
      });
    };
    position();
    window.addEventListener("resize", position);
    document.addEventListener("scroll", position, true);
    return () => {
      window.removeEventListener("resize", position);
      document.removeEventListener("scroll", position, true);
    };
  }, [anchor]);
  const context =
    anchor.current?.closest<HTMLElement>("[data-ledger-context]")?.dataset.ledgerContext;
  return createPortal(
    <div
      data-ledger-context={context}
      className={`transaction-filter-overlay ${desktop ? "is-desktop" : "is-mobile modal-backdrop"}`}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={t("filters")}
        className="transaction-filter-dialog rounded-[14px] border border-edge bg-card text-ink shadow-2xl"
        style={desktop ? { position: "fixed", width: desktopWidth, ...geometry } : undefined}
      >
        <FilterDialogHeader
          title={desktop ? t("filters") : t("filterTransactions")}
          onClose={onClose}
        />
        {children}
      </div>
    </div>,
    document.body,
  );
}
