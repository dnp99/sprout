"use client";
import { useTranslations } from "next-intl";
import { ConfirmAction } from "@/components/ui/ConfirmAction";
import { Modal } from "@/components/ui/overlays";
import { useFormatters } from "@/i18n/useFormatters";
import type { ListedAccount } from "@/lib/bank-sync/account-list";
import type { BankConnection } from "@/lib/bank-sync/dto";
import { formatPickerDay } from "@/lib/date-picker";
import { localCalendarDate } from "@/lib/calendar";
import type { BankError } from "./useBanks";

/** What is rarely needed about one bank: its state, start date and leaving it. */
export function ManageBank({
  bank,
  enabled,
  busy,
  error,
  onReconnect,
  onDisconnect,
  onClose,
}: {
  bank: BankConnection;
  /** False once bank sync is switched off, when only disconnecting is left. */
  enabled: boolean;
  busy: boolean;
  error: BankError | null;
  onReconnect: () => void;
  onDisconnect: () => void;
  onClose: () => void;
}) {
  const t = useTranslations("settingsPage.banks");
  const a = useTranslations("accounts");
  const { locale } = useFormatters();
  const updated = useLastUpdated(bank);
  const signIn = bank.status === "needs_reconnect" || bank.status === "expiring";
  const state = !enabled
    ? t("paused")
    : bank.status === "needs_reconnect"
      ? t("reconnect")
      : bank.status === "expiring"
        ? t("reconnectSoon")
        : a("working");
  return (
    <Modal title={bank.institutionName} width={420} onClose={onClose}>
      <p
        className={`text-body ${enabled && bank.status === "needs_reconnect" ? "text-danger" : "text-ink"}`}
      >
        {state}
      </p>
      {bank.status !== "choosing" && (
        <p className="mt-1 text-label text-muted">
          {t(bank.startDate > localCalendarDate() ? "starts" : "since", {
            date: formatPickerDay(bank.startDate, locale),
          })}
        </p>
      )}
      {bank.status !== "choosing" && <p className="mt-1 text-label text-muted">{updated}</p>}
      {error && (
        <p role="alert" className="mt-3 text-body text-danger">
          {t(error)}
        </p>
      )}
      <div className="mt-5 flex flex-wrap gap-2">
        {enabled && signIn && (
          <button
            type="button"
            disabled={busy}
            onClick={onReconnect}
            className="action-button min-h-11 rounded-[10px] bg-primary px-4 text-body font-semibold text-onprimary disabled:opacity-50"
          >
            {t("reconnectAction")}
          </button>
        )}
        <ConfirmAction
          title={t("disconnectBank", { bank: bank.institutionName })}
          message={t("disconnectMessage")}
          confirmLabel={t("disconnect")}
          disabled={busy}
          onClick={onDisconnect}
          className="action-button min-h-11 rounded-[10px] border border-danger px-4 text-body font-semibold text-danger disabled:opacity-50"
        >
          {t("disconnect")}
        </ConfirmAction>
      </div>
    </Modal>
  );
}

/** "Updated Dec 27, 2026, 9:41 AM", in the reader's own time zone. */
export function useLastUpdated(bank: BankConnection): string {
  const t = useTranslations("accounts");
  const { locale } = useFormatters();
  if (!bank.lastSyncedAt) return t("notUpdated");
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(bank.lastSyncedAt),
  );
  return t("updated", { date });
}

/** Beside a balance, which can be a day behind the bank's own app. */
export function LastUpdated({
  account,
  className = "",
}: {
  account: ListedAccount;
  className?: string;
}) {
  const updated = useLastUpdated(account.bank);
  if (!account.bank.showsBalances) return null;
  return <p className={`text-meta text-muted ${className}`}>{updated}</p>;
}
