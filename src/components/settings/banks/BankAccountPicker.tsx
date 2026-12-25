"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLocale, useTranslations } from "next-intl";
import { Checkbox } from "@/components/ui/Checkbox";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DatePicker } from "@/components/ui/DatePicker";
import { LoadingIndicator } from "@/components/ui/LoadingIndicator";
import { fetchBankAccounts, finishConnectionReq } from "@/lib/bank-sync/client";
import type { BankAccountOptions, BankConnection } from "@/lib/bank-sync/dto";
import { formatPickerDay } from "@/lib/date-picker";

/** The step after signing in at a bank: which accounts, and from what date. It
 *  reappears on the next visit if someone leaves before finishing. */
export function BankAccountPicker({
  connection,
  onDone,
  onCancel,
}: {
  connection: BankConnection;
  onDone: () => Promise<void>;
  onCancel: () => Promise<void>;
}) {
  const t = useTranslations("settingsPage.banks");
  const locale = useLocale();
  const [options, setOptions] = useState<BankAccountOptions | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const [startDate, setStartDate] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"errAccounts" | "errSave" | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const next = await fetchBankAccounts(connection.id);
      setOptions(next);
      setChosen(next.accounts.filter((a) => !a.unavailable).map((a) => a.id));
      setStartDate(next.today);
    } catch {
      setError("errAccounts");
    }
  }, [connection.id]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void load();
  }, [load]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch {
      setError("errSave");
    } finally {
      setBusy(false);
    }
  }

  const available = options?.accounts.some((account) => !account.unavailable);
  return (
    <div className="border-t border-edge pt-4">
      <h4 className="text-body font-semibold text-ink">{connection.institutionName}</h4>
      {!options && !error && (
        <p role="status" className="mt-2 flex items-center gap-2 text-body text-muted">
          <LoadingIndicator />
          {t("loading")}
        </p>
      )}
      {options && (
        <>
          <fieldset disabled={busy} className="mt-2">
            <legend className="text-label font-medium text-muted">{t("accounts")}</legend>
            {options.accounts.map((account) => (
              <Checkbox
                key={account.id}
                label={[account.name, account.mask && t("endsIn", { mask: account.mask })]
                  .filter(Boolean)
                  .join(", ")}
                checked={chosen.includes(account.id)}
                disabled={!!account.unavailable}
                onChange={() =>
                  setChosen((ids) =>
                    ids.includes(account.id)
                      ? ids.filter((id) => id !== account.id)
                      : [...ids, account.id],
                  )
                }
                className="min-h-11 w-full gap-3 py-1.5"
              >
                <span className="min-w-0">
                  <span
                    className={`block break-words text-body font-medium ${account.unavailable ? "text-muted" : "text-ink"}`}
                  >
                    {account.name}
                  </span>
                  <span className="block text-meta text-muted">
                    {account.unavailable
                      ? t(account.unavailable)
                      : account.mask && t("endsIn", { mask: account.mask })}
                  </span>
                </span>
              </Checkbox>
            ))}
          </fieldset>
          {available ? (
            <div className="mt-3">
              <span className="text-label font-medium text-muted">{t("startFrom")}</span>
              <DatePicker
                aria-label={t("startFrom")}
                value={startDate}
                min={options.earliest}
                max={options.latest}
                required
                disabled={busy}
                onChange={(event) => setStartDate(event.target.value)}
                className="mt-1 min-h-11 w-full rounded-[10px] border border-edge bg-card px-3 text-control text-ink"
              />
              <p className="mt-1 text-meta text-muted">{t("startHint")}</p>
            </div>
          ) : (
            <p className="mt-2 text-body text-muted">{t("noneAvailable")}</p>
          )}
        </>
      )}
      {error && (
        <p role="alert" className="mt-3 text-body text-danger">
          {t(error)}
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        {available && (
          <button
            type="button"
            disabled={busy || !chosen.length || !startDate}
            onClick={() => setConfirming(true)}
            className="action-button min-h-11 rounded-[10px] bg-primary px-4 text-body font-semibold text-onprimary disabled:opacity-50"
          >
            {busy ? t("saving") : t("save")}
          </button>
        )}
        {error === "errAccounts" && (
          <button
            type="button"
            onClick={() => void load()}
            className="action-button min-h-11 rounded-[10px] border border-edge px-4 text-body font-semibold text-ink"
          >
            {t("retry")}
          </button>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={() => void run(onCancel)}
          className="action-button min-h-11 rounded-[10px] border border-edge px-4 text-body font-semibold text-ink disabled:opacity-50"
        >
          {t("cancel")}
        </button>
      </div>
      {/* The date defaults to today and is fixed once saved, so it is easy to miss. */}
      {confirming &&
        createPortal(
          <ConfirmDialog
            destructive={false}
            title={t("confirmStart", { date: formatPickerDay(startDate, locale) })}
            message={t("confirmStartBody", { count: chosen.length })}
            confirmLabel={t("save")}
            cancelLabel={t("goBack")}
            onCancel={() => setConfirming(false)}
            onConfirm={() => {
              setConfirming(false);
              void run(async () => {
                await finishConnectionReq(connection.id, chosen, startDate);
                await onDone();
              });
            }}
          />,
          document.body,
        )}
    </div>
  );
}
