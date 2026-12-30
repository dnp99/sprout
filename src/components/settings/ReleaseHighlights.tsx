"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  ArrowRightLeft,
  ArrowUpRight,
  Bell,
  Landmark,
  Palette,
  Shapes,
  Split,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { fetchBankSync } from "@/lib/bank-sync/client";
import { CURRENT_RELEASE } from "@/lib/whats-new";
import { useStore } from "@/state/store";

/** Where a highlight leads. Whoever shows the list decides what must close first. */
export type HighlightTarget = "appearance" | "accounts" | { href: string };

/** Bank sync is invite-only for now. Everyone hears about it, but only people who can use it
 * are sent to it. Null until known, so the text never changes in view. */
export function useCanConnectBank() {
  const [canConnect, setCanConnect] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    fetchBankSync()
      .then(({ enabled }) => live && setCanConnect(enabled))
      .catch(() => live && setCanConnect(false));
    return () => {
      live = false;
    };
  }, []);
  return canConnect;
}

export function useReleaseDate() {
  const locale = useStore((s) => s.locale);
  return new Date(`${CURRENT_RELEASE.publishedOn}T12:00:00Z`).toLocaleDateString(locale, {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

const looks = {
  /** The announcement: one card each. */
  cards: {
    list: "space-y-2",
    row: "rounded-[14px] border border-edge bg-track px-4 py-3",
    icon: "mt-0.5 shrink-0 text-primary",
  },
  /** The bell: rows like its notifications. */
  rows: {
    list: "divide-y divide-edge",
    row: "px-6 py-3 lg:px-4",
    icon: "feature-icon flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-track text-muted",
  },
};

/** The current release, one highlight at a time. */
export function ReleaseHighlights({
  look,
  canConnect,
  disabled = false,
  onOpen,
}: {
  look: keyof typeof looks;
  canConnect: boolean;
  disabled?: boolean;
  onOpen: (target: HighlightTarget) => void;
}) {
  const t = useTranslations("whatsNew");
  const group = /^\/groups\/[^/]+/.exec(usePathname())?.[0];
  const highlights: { key: string; icon: LucideIcon; target?: HighlightTarget }[] = [
    { key: "themes", icon: Palette, target: "appearance" },
    canConnect
      ? { key: "banks", icon: Landmark, target: "accounts" }
      : { key: "banksSoon", icon: Landmark },
    // Only Personal records can move, so this leaves a group; Trends stays in it.
    { key: "move", icon: ArrowRightLeft, target: { href: "/transactions" } },
    { key: "trends", icon: TrendingUp, target: { href: `${group ?? ""}/trends` } },
    { key: "bell", icon: Bell },
    { key: "icons", icon: Shapes, target: "appearance" },
    { key: "split", icon: Split },
  ];
  const style = looks[look];
  return (
    <div className={style.list}>
      {highlights.map(({ key, icon: Icon, target }) => (
        <section key={key} className={`flex items-start gap-3 ${style.row}`}>
          <span className={style.icon} aria-hidden="true">
            <Icon size={look === "rows" ? 16 : 17} strokeWidth={2} />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-ink">{t(`${key}.title`)}</h3>
            <p className="mt-0.5 text-[13px] leading-normal text-muted">{t(`${key}.body`)}</p>
            {/* The 44px tap area reaches into the spacing around the link. */}
            {target && (
              <button
                type="button"
                disabled={disabled}
                onClick={() => onOpen(target)}
                className="-mb-3 -mt-1.5 inline-flex min-h-11 items-center gap-1.5 text-[13px] font-semibold text-primary disabled:opacity-50"
              >
                {t(`${key}.action`)}
                <ArrowUpRight size={15} strokeWidth={2} aria-hidden />
              </button>
            )}
          </div>
        </section>
      ))}
    </div>
  );
}
