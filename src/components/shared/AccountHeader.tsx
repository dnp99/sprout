"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useStore } from "@/state/store";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { LedgerContextLabel } from "./LedgerContextLabel";
import { MobileAccountMenu, type SettingsLink } from "@/components/settings/MobileAccountMenu";

/** The phone header: whose page this is, the ledger switcher and the avatar menu. */
export function AccountHeader({
  compact = false,
  responsiveCompact = false,
  ledgerContext = <LedgerContextLabel />,
  transactionContext,
  identityTitle,
  identityDetail,
  settings,
  onNavigate,
}: {
  compact?: boolean;
  responsiveCompact?: boolean;
  ledgerContext?: ReactNode;
  /** Opt-in compact page identity; existing callers retain the greeting. */
  transactionContext?: ReactNode;
  identityTitle?: string;
  /** A quiet line under the page title, such as who shares a group. */
  identityDetail?: ReactNode;
  settings: SettingsLink;
  /** How the bell opens a page, where leaving this one needs a check first. */
  onNavigate?: (href: string) => void;
}) {
  const user = useStore((s) => s.user);
  const t = useTranslations();
  return (
    <div
      className={`account-header ${transactionContext ? "transaction-account-header" : ""} flex min-h-11 items-center gap-3 pb-3 lg:justify-start ${compact ? (responsiveCompact ? "justify-between lg:justify-center" : "justify-center") : "justify-between"}`}
    >
      {transactionContext ? (
        <div className="min-w-0 flex-1">
          <div className="transaction-page-identity">
            <div className="transaction-page-title">
              <h1 className="text-[20px] font-bold tracking-[-.02em] text-ink">
                {identityTitle ?? t("nav.transactions")}
              </h1>
              {identityDetail}
            </div>
            {transactionContext}
          </div>
        </div>
      ) : (
        (!compact || responsiveCompact) && (
          <div
            className={`min-w-0 flex-1 lg:order-2 ${compact && responsiveCompact ? "lg:hidden" : ""}`}
          >
            <h1
              className={`account-greeting min-w-0 break-words lg:text-[16px] text-[20px] font-bold leading-tight text-ink`}
            >
              {t("home.greeting", { name: user.greetingName })}
            </h1>
            <div className="mt-1 min-w-0">{ledgerContext}</div>
          </div>
        )
      )}
      <div className="flex shrink-0 items-center">
        <NotificationBell layout="phone" context={settings.context} onNavigate={onNavigate} />
        <MobileAccountMenu settings={settings} />
      </div>
    </div>
  );
}
