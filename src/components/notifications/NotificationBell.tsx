"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Bell } from "lucide-react";
import { useTranslations } from "next-intl";
import { openAccounts } from "@/components/accounts/open-accounts";
import { AppearanceDialog } from "@/components/settings/AppearanceDialog";
import type { HighlightTarget } from "@/components/settings/ReleaseHighlights";
import { LoadingStatus } from "@/components/ui/LoadingIndicator";
import { Modal } from "@/components/ui/overlays";
import { Popover } from "@/components/ui/Popover";
import { TabList, TabPanel, Tabs } from "@/components/ui/Tabs";
import { useDesktop } from "@/hooks/useDesktop";
import type { InboxItem } from "@/lib/inbox/dto";
import { abandonMobileHistoryLayers } from "@/lib/pwa/mobile-history";
import { InboxList } from "./InboxList";
import { ReleaseNews } from "./ReleaseNews";
import { useInbox } from "./useInbox";

const PANEL_WIDTH = 400;
const TABS = ["inbox", "news"] as const;
type BellTab = (typeof TABS)[number];

/** The bell: notifications and What's new, in a panel beside the desktop rail and a dialog on
 *  phones. Both layouts are mounted
 *  at once, so only the one on screen asks for news or opens. */
export function NotificationBell({
  layout,
  context,
  onNavigate,
}: {
  layout: "rail" | "phone";
  context: "personal" | "group";
  /** A group checks for unsaved work before leaving a page. */
  onNavigate?: (href: string) => void;
}) {
  const t = useTranslations("inbox");
  const news = useTranslations("whatsNew");
  const router = useRouter();
  const shown = useDesktop() === (layout === "rail");
  const { items, reload, markRead, clear } = useInbox(shown);
  // What this opening shows. It keeps its New section after the items are marked as read.
  const [view, setView] = useState<InboxItem[] | null>(null);
  const [position, setPosition] = useState<{ left: number; top: number; maxHeight: number }>();
  const [failed, setFailed] = useState<"load" | "clear" | null>(null);
  const [clearing, setClearing] = useState(false);
  const [tab, setTab] = useState<BellTab>("inbox");
  const [appearance, setAppearance] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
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
    setTab("inbox");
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
  const push = (href: string) =>
    onNavigate ? onNavigate(href) : router.push(href, { scroll: false });
  const openItem = (href: string) => leave(() => push(href));
  function openHighlight(target: HighlightTarget) {
    if (target === "appearance") {
      dismiss();
      setAppearance(true);
    } else if (target === "accounts") leave(() => openAccounts(push));
    else openItem(target.href);
  }
  function selectTab(next: BellTab) {
    setTab(next);
    // The tabs share one scrolling area, which would keep the last one's place.
    scroller.current?.closest(".overflow-y-auto")?.scrollTo?.({ top: 0 });
  }

  const clearButton = tab === "inbox" && !!view?.length && (
    <button
      type="button"
      disabled={clearing}
      onClick={() => void clearAll()}
      className="action-button w-full rounded-[10px] border border-edge font-semibold text-ink disabled:opacity-50 lg:min-h-10 lg:text-label"
    >
      {t("clearAll")}
    </button>
  );
  const inbox = (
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

  const heading = (
    <TabList
      options={[
        { value: "inbox", label: t("title") },
        { value: "news", label: news("menu") },
      ]}
      label={t("title")}
      appearance="titles"
    />
  );
  const content = (
    <div ref={scroller}>
      <TabPanel values={TABS}>
        {tab === "inbox" ? inbox : <ReleaseNews onOpen={openHighlight} />}
      </TabPanel>
    </div>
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
          <div data-ledger-context={context}>
            <Tabs value={tab} onChange={selectTab}>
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
                  <div className="shrink-0 border-b border-edge px-4 py-1.5">{heading}</div>
                  <div className="min-h-0 overflow-y-auto overscroll-contain">{content}</div>
                  {clearButton && (
                    <div className="shrink-0 border-t border-edge px-4 py-3">{clearButton}</div>
                  )}
                </div>
              ) : (
                <Modal
                  title={heading}
                  label={t("title")}
                  onClose={close}
                  footer={clearButton || undefined}
                >
                  {/* Rows run to the dialog's edges, like the panel's. */}
                  <div className="-mx-6 -mb-6 -mt-4">{content}</div>
                </Modal>
              )}
            </Tabs>
          </div>,
          document.body,
        )}
      {appearance && <AppearanceDialog context={context} onClose={() => setAppearance(false)} />}
    </Popover>
  );
}
