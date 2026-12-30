"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Bell, Settings } from "lucide-react";
import { useTranslations } from "next-intl";
import type { SettingsLink } from "@/components/settings/MobileAccountMenu";
import { LoadingStatus } from "@/components/ui/LoadingIndicator";
import { Modal } from "@/components/ui/overlays";
import { Popover } from "@/components/ui/Popover";
import { useDesktop } from "@/hooks/useDesktop";
import type { InboxItem } from "@/lib/inbox/dto";
import { abandonMobileHistoryLayers } from "@/lib/pwa/mobile-history";
import { InboxList } from "./InboxList";
import { useInbox } from "./useInbox";

const PANEL_WIDTH = 400;

/** The bell: a panel beside the desktop rail, a dialog on phones. Both layouts are mounted
 *  at once, so only the one on screen asks for news or opens. */
export function NotificationBell({
  layout,
  settings,
  onNavigate,
}: {
  layout: "rail" | "phone";
  settings: SettingsLink;
  /** A group checks for unsaved work before leaving a page. */
  onNavigate?: (href: string) => void;
}) {
  const t = useTranslations("inbox");
  const router = useRouter();
  const shown = useDesktop() === (layout === "rail");
  const { items, reload, markRead, clear } = useInbox(shown);
  // What this opening shows. It keeps its New section after the items are marked as read.
  const [view, setView] = useState<InboxItem[] | null>(null);
  const [position, setPosition] = useState<{ left: number; top: number; maxHeight: number }>();
  const [failed, setFailed] = useState<"load" | "clear" | null>(null);
  const [clearing, setClearing] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const opening = useRef(0);
  const id = useId();
  const open = shown && Boolean(position);
  const unread = items?.filter((item) => item.unread).length ?? 0;

  const dismiss = useCallback(() => {
    opening.current++;
    setPosition(undefined);
  }, []);
  const close = useCallback(() => {
    dismiss();
    button.current?.focus();
  }, [dismiss]);

  useEffect(() => {
    if (!open || layout !== "rail") return;
    panel.current?.focus();
    window.addEventListener("resize", dismiss);
    return () => window.removeEventListener("resize", dismiss);
  }, [open, layout, dismiss]);

  async function load() {
    const mine = ++opening.current;
    setFailed(null);
    setView(items);
    try {
      const latest = await reload();
      if (mine !== opening.current) return;
      setView(latest);
      markRead(latest);
    } catch {
      if (mine !== opening.current) return;
      if (items) markRead(items);
      else setFailed("load");
    }
  }

  function toggle(anchor: HTMLButtonElement) {
    if (open) return close();
    const rect = anchor.getBoundingClientRect();
    const top = rect.bottom + 8;
    setPosition({
      left: Math.max(12, Math.min(rect.left, window.innerWidth - PANEL_WIDTH - 12)),
      top,
      maxHeight: Math.min(560, window.innerHeight - top - 12),
    });
    void load();
  }

  async function clearAll() {
    if (!view?.length || clearing) return;
    const mine = opening.current;
    setClearing(true);
    setFailed(null);
    try {
      await clear(view);
      if (mine === opening.current) setView([]);
    } catch {
      if (mine === opening.current) setFailed("clear");
    } finally {
      setClearing(false);
    }
  }

  /** The phone dialog's Back entry goes first, or it would undo the navigation. */
  function leave(go: () => void) {
    dismiss();
    abandonMobileHistoryLayers();
    go();
  }
  const openItem = (href: string) =>
    leave(() => (onNavigate ? onNavigate(href) : router.push(href, { scroll: false })));

  const settingsButton = (
    <button
      type="button"
      aria-label={t("settings")}
      title={t("settings")}
      disabled={settings.disabled}
      onClick={() => leave(() => settings.onOpen("notifications"))}
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] text-muted hover:bg-track hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50 lg:h-9 lg:w-9"
    >
      <Settings size={17} strokeWidth={2} aria-hidden="true" />
    </button>
  );
  const clearButton = (className: string) =>
    !!view?.length && (
      <button
        type="button"
        disabled={clearing}
        onClick={() => void clearAll()}
        className={`border border-edge font-semibold text-ink disabled:opacity-50 ${className}`}
      >
        {t("clearAll")}
      </button>
    );
  const content = (
    <>
      {failed && (
        <div role="alert" className="px-4 py-3 text-label text-danger">
          {t(failed === "load" ? "loadFailed" : "clearFailed")}
          {failed === "load" && (
            <button
              type="button"
              onClick={() => void load()}
              className="ml-2 min-h-11 font-semibold text-ink underline lg:min-h-0"
            >
              {t("retry")}
            </button>
          )}
        </div>
      )}
      {view?.length ? (
        <InboxList items={view} onOpen={openItem} />
      ) : view ? (
        <p className="px-4 py-10 text-center text-label text-muted">{t("empty")}</p>
      ) : (
        !failed && (
          <div className="flex justify-center py-10">
            <LoadingStatus size={24} />
          </div>
        )
      )}
    </>
  );

  return (
    <Popover
      open={open && layout === "rail"}
      onClose={close}
      portalBoundary={panel}
      // On phones the button's empty edge takes the header's gap, so group names keep theirs.
      className={`relative shrink-0 ${layout === "phone" ? "-ml-2" : ""}`}
    >
      <button
        ref={button}
        type="button"
        aria-label={unread ? t("titleUnread", { count: unread }) : t("title")}
        title={t("title")}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open && layout === "rail" ? id : undefined}
        onClick={(event) => toggle(event.currentTarget)}
        className="relative flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-track focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary lg:h-9 lg:w-9"
      >
        <Bell size={layout === "rail" ? 17 : 20} strokeWidth={2} aria-hidden="true" />
        {unread > 0 && (
          // The primary ink, not its fill, which is the rail's own colour in Vibrant.
          <span
            data-unread
            aria-hidden="true"
            className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-current text-primary lg:right-2 lg:top-2"
          />
        )}
      </button>
      {open &&
        createPortal(
          // Portaled content sits outside its ledger, so it restates the ledger's tokens.
          <div data-ledger-context={settings.context}>
            {layout === "rail" ? (
              <div
                ref={panel}
                id={id}
                role="dialog"
                aria-label={t("title")}
                tabIndex={-1}
                className="fixed z-[80] flex flex-col overflow-hidden rounded-[14px] border border-edge bg-card text-ink shadow-lg outline-none"
                style={{ ...position, width: PANEL_WIDTH }}
              >
                <div className="flex shrink-0 items-center gap-2 px-4 py-3">
                  <h2 className="flex-1 text-[17px] font-bold">{t("title")}</h2>
                  {clearButton("h-9 rounded-[10px] px-3 text-label hover:bg-track")}
                  {settingsButton}
                </div>
                <div className="min-h-0 overflow-y-auto overscroll-contain">{content}</div>
              </div>
            ) : (
              <Modal
                title={t("title")}
                onClose={close}
                headerAction={settingsButton}
                footer={clearButton("action-button") || undefined}
              >
                {/* Rows run to the dialog's edges, like the panel's. */}
                <div className="-mx-6 -mb-6 -mt-4">{content}</div>
              </Modal>
            )}
          </div>,
          document.body,
        )}
    </Popover>
  );
}
