"use client";

import { useCallback, useEffect, useState } from "react";
import { Landmark } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { ConfirmAction } from "@/components/ui/ConfirmAction";
import type { AppLocale } from "@/lib/locale";
import {
  createLinkTokenReq,
  disconnectBankReq,
  fetchBankSync,
  startConnectionReq,
} from "@/lib/bank-sync/client";
import type { BankConnection, BankSyncStatus } from "@/lib/bank-sync/dto";
import { formatPickerDay } from "@/lib/date-picker";
import { BankAccountPicker } from "./BankAccountPicker";
import { openPlaidLink, takeBankReturn } from "./plaid-link";

/** Settings → Personal capture → Banks (plan 040). Shows nothing to people
 *  without the feature, unless they still have a bank to disconnect. */
export function BanksCard() {
  const t = useTranslations("settingsPage.banks");
  const locale = useLocale() as AppLocale;
  const [status, setStatus] = useState<BankSyncStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"errConnect" | "errDisconnect" | null>(null);

  const reload = useCallback(async () => setStatus(await fetchBankSync()), []);

  /** `resume` continues a sign-in that took place on the bank's own site. */
  const connect = useCallback(
    async (resume?: { token: string; receivedRedirectUri: string }) => {
      setBusy(true);
      setError(null);
      try {
        const token = resume?.token ?? (await createLinkTokenReq(locale)).linkToken;
        const publicToken = await openPlaidLink(token, resume?.receivedRedirectUri);
        if (publicToken) {
          await startConnectionReq(publicToken);
          await reload();
        }
      } catch {
        setError("errConnect");
      } finally {
        setBusy(false);
      }
    },
    [locale, reload],
  );

  useEffect(() => {
    // A failed load stays silent: most people do not have this feature.
    fetchBankSync()
      .then(setStatus)
      .catch(() => {});
    const resume = takeBankReturn();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- continues once, on return
    if (resume) void connect(resume);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once on mount
  }, []);

  async function disconnect(id: string) {
    await disconnectBankReq(id);
    await reload();
  }
  async function confirmDisconnect(id: string) {
    setBusy(true);
    setError(null);
    try {
      await disconnect(id);
    } catch {
      setError("errDisconnect");
    } finally {
      setBusy(false);
    }
  }

  if (!status || (!status.enabled && !status.connections.length)) return null;
  const { enabled, connections } = status;
  const choosing = (connection: BankConnection) => enabled && connection.status === "choosing";
  return (
    <section
      aria-labelledby="banks-title"
      className="rounded-[14px] border border-edge bg-card p-5"
    >
      <div className="flex items-center gap-2">
        <Landmark size={16} strokeWidth={2} className="text-primary" />
        <h3 id="banks-title" className="text-[15px] font-bold text-ink">
          {t("title")}
        </h3>
      </div>
      <p className="mt-2 text-body text-muted">{enabled ? t("intro") : t("paused")}</p>
      {enabled && <p className="mt-1 text-body text-muted">{t("automatic")}</p>}

      <div className="mt-4 space-y-4">
        {connections.map((connection) =>
          choosing(connection) ? (
            <BankAccountPicker
              key={connection.id}
              connection={connection}
              onDone={reload}
              onCancel={() => disconnect(connection.id)}
            />
          ) : (
            <div
              key={connection.id}
              className="flex flex-wrap items-center justify-between gap-3 border-t border-edge pt-4"
            >
              <div className="min-w-0 flex-1 basis-48">
                <h4 className="break-words text-body font-semibold text-ink">
                  {connection.institutionName}
                </h4>
                {connection.accounts.length > 0 && (
                  <p className="break-words text-label text-muted">
                    {connection.accounts
                      .map(({ name, mask }) => (mask ? t("accountEnding", { name, mask }) : name))
                      .join(", ")}
                  </p>
                )}
                {connection.status === "needs_reconnect" && (
                  <p className="text-label text-danger">{t("reconnect")}</p>
                )}
                {connection.status !== "choosing" && (
                  <p className="text-meta text-muted">
                    {t("since", { date: formatPickerDay(connection.startDate, locale) })}
                  </p>
                )}
              </div>
              <ConfirmAction
                title={t("disconnectBank", { bank: connection.institutionName })}
                message={t("disconnectMessage")}
                confirmLabel={t("disconnect")}
                disabled={busy}
                onClick={() => void confirmDisconnect(connection.id)}
                className="action-button min-h-11 rounded-[10px] border border-danger px-4 text-body font-semibold text-danger disabled:opacity-50"
              >
                {t("disconnect")}
              </ConfirmAction>
            </div>
          ),
        )}
      </div>

      {error && (
        <p role="alert" className="mt-3 text-body text-danger">
          {t(error)}
        </p>
      )}
      {enabled && !connections.some(choosing) && (
        <>
          <p className="mt-4 text-label text-muted">{t("consent")}</p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void connect()}
            className="action-button mt-3 min-h-11 rounded-[10px] bg-primary px-4 text-body font-semibold text-onprimary disabled:opacity-50"
          >
            {busy ? t("connecting") : connections.length ? t("connectAnother") : t("connect")}
          </button>
        </>
      )}
    </section>
  );
}
