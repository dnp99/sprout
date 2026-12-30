"use client";
import { LoadingIndicator } from "@/components/ui/LoadingIndicator";

import { createPortal } from "react-dom";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Sparkles } from "lucide-react";
import { Modal } from "@/components/ui/overlays";
import { CURRENT_RELEASE, hasUnseenRelease } from "@/lib/whats-new";
import { abandonMobileHistoryLayers } from "@/lib/pwa/mobile-history";
import { useStore } from "@/state/store";
import { openAccounts } from "@/components/accounts/open-accounts";
import { AppearanceDialog } from "./AppearanceDialog";
import {
  ReleaseHighlights,
  useCanConnectBank,
  useReleaseDate,
  type HighlightTarget,
} from "./ReleaseHighlights";

const BUSY = '[role="dialog"], [role="alertdialog"], [role="menu"], [data-install-offer]';

/** One account acknowledgement covers both dismissal and following a release highlight. */
export function WhatsNewDialog({ onDone }: { onDone: () => void }) {
  const t = useTranslations("whatsNew");
  const seen = useStore((s) => s.user.whatsNewSeenVersion);
  const acknowledge = useStore((s) => s.acknowledgeRelease);
  const router = useRouter();
  const pathname = usePathname();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const lock = useRef(false);
  const canConnect = useCanConnectBank();
  const date = useReleaseDate();
  const [appearance, setAppearance] = useState(false);
  const finish = async (then: () => void = onDone) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(false);
    try {
      if (hasUnseenRelease(seen)) await acknowledge(CURRENT_RELEASE.version);
      then();
    } catch {
      setError(true);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  if (canConnect === null) return null;
  const context = pathname.startsWith("/groups") ? "group" : "personal";
  if (appearance) return <AppearanceDialog context={context} onClose={onDone} />;
  const follow = (target: HighlightTarget) => () => {
    if (target === "appearance") return setAppearance(true);
    onDone();
    if (target === "accounts") return openAccounts(router.push);
    abandonMobileHistoryLayers();
    router.push(target.href);
  };
  // Keep the overlay outside responsive Settings trees when the viewport changes.
  return createPortal(
    <div data-ledger-context={context}>
      <Modal title={t("title")} subtitle={date} width={480} onClose={() => void finish()}>
        <ReleaseHighlights
          look="cards"
          canConnect={canConnect}
          disabled={busy}
          onOpen={(target) => void finish(follow(target))}
        />
        {error && (
          <p role="alert" className="mt-3 text-sm text-danger">
            {t("saveFailed")}
          </p>
        )}
        <button
          type="button"
          onClick={() => void finish()}
          disabled={busy}
          className="action-button mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-primary px-4 py-3 text-sm font-semibold text-onprimary disabled:opacity-50"
        >
          {busy && <LoadingIndicator size={16} />}
          {t(busy ? "saving" : "gotIt")}
        </button>
      </Modal>
    </div>,
    document.body,
  );
}

/** Every screen size announces a release: people on phones are the ones whose
 * controls moved. Open dialogs and the phone install offer always go first. */
export function WhatsNewPrompt() {
  const userId = useStore((s) => s.user.id);
  const seen = useStore((s) => s.user.whatsNewSeenVersion);
  // Whose announcement is open. It outlives the acknowledgement, so Appearance can follow it.
  const [openFor, setOpenFor] = useState<string | null>(null);
  const unseen = hasUnseenRelease(seen);
  useEffect(() => {
    if (!unseen) return;
    let timer: ReturnType<typeof setTimeout>;
    const offer = () => {
      if (document.hidden || document.querySelector(BUSY)) {
        timer = setTimeout(offer, 3000);
      } else setOpenFor(userId);
    };
    timer = setTimeout(offer, 3000);
    return () => clearTimeout(timer);
  }, [unseen, userId]);
  if (openFor !== userId) return null;
  return <WhatsNewDialog key={userId} onDone={() => setOpenFor(null)} />;
}

/** Manual access stays available after dismissal, on desktop and phones. */
export function WhatsNewCard() {
  const t = useTranslations("whatsNew");
  const [open, setOpen] = useState(false);
  return (
    <section className="rounded-[14px] border border-edge bg-card p-5">
      <div className="flex items-start gap-3">
        <Sparkles size={17} strokeWidth={2} className="mt-0.5 shrink-0 text-primary" aria-hidden />
        <div>
          <h3 className="text-[15px] font-bold text-ink">{t("title")}</h3>
          <p className="mt-1 text-[13px] text-muted">{t("settingsDescription")}</p>
          <button
            type="button"
            className="mt-3 min-h-11 rounded-[10px] border border-edge px-4 py-2 text-[13px] font-semibold text-ink hover:bg-track"
            onClick={() => setOpen(true)}
          >
            {t("viewUpdates")}
          </button>
        </div>
      </div>
      {open && <WhatsNewDialog onDone={() => setOpen(false)} />}
    </section>
  );
}
