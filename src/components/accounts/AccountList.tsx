"use client";
import { useEffect, useState } from "react";
import { Landmark } from "lucide-react";
import { useTranslations } from "next-intl";
import { LoadingRegion } from "@/components/ui/LoadingIndicator";
import { PageAlert } from "@/components/ui/PageAlert";
import { hasBankAccess, useBankSync } from "@/hooks/useBankSync";
import { useFormatters } from "@/i18n/useFormatters";
import { listAccounts } from "@/lib/bank-sync/account-list";
import type { BankConnection } from "@/lib/bank-sync/dto";
import { formatPickerDay } from "@/lib/date-picker";
import { localCalendarDate } from "@/lib/calendar";
import { useStore } from "@/state/store";
import { AccountRows } from "./AccountRows";
import { BankAccountPicker } from "./BankAccountPicker";
import { BankConsent } from "./BankConsent";
import { ManageBank, useLastUpdated } from "./ManageBank";
import { ShowBalances } from "./ShowBalances";
import { useBanks } from "./useBanks";

const PRIMARY =
  "action-button min-h-11 rounded-[10px] bg-primary px-4 text-body font-semibold text-onprimary disabled:opacity-50";

/** The Accounts page's list: accounts by kind, then the banks they come from. Render it
 *  in the visible layout only, since it can connect a bank. */
export function AccountList({
  selectedId,
  onSelect,
}: {
  selectedId?: string;
  onSelect: (id: string) => void;
}) {
  const t = useTranslations("settingsPage.banks");
  const a = useTranslations("accounts");
  const alert = useTranslations("bankSignIn");
  const set = useStore((s) => s.set);
  const { locale } = useFormatters();
  const { status, failed, reload, retry } = useBankSync(true);
  const banks = useBanks(reload);
  const [consenting, setConsenting] = useState(false);
  const [managing, setManaging] = useState<string | null>(null);

  // The address can be typed or bookmarked, but the page is only for people with banks.
  const denied = !!status && !hasBankAccess(status);
  useEffect(() => {
    if (denied) set({ webView: "overview", mobileScreen: "home" });
  }, [denied, set]);

  if (failed)
    return (
      <div className="rounded-[14px] border border-edge bg-card p-5">
        <p role="alert" className="text-body text-ink">
          {t("errAccounts")}
        </p>
        <button type="button" onClick={retry} className={`${PRIMARY} mt-4`}>
          {t("retry")}
        </button>
      </div>
    );
  if (!status || denied) return <LoadingRegion />;

  const { enabled, connections } = status;
  const accounts = listAccounts(status);
  const choosing = (bank: BankConnection) => enabled && bank.status === "choosing";
  // Under a sign-in alert, since these balances will not change until it is dealt with.
  const stale = ({ accounts: held, lastSyncedAt }: BankConnection) =>
    lastSyncedAt && held.some((account) => account.balanceCents !== null)
      ? ` ${a("balancesFrom", { date: formatPickerDay(localCalendarDate(new Date(lastSyncedAt)), locale) })}`
      : "";
  const managed = connections.find((bank) => bank.id === managing);
  const errorLine = banks.error && (
    <p role="alert" className="text-body text-danger">
      {t(banks.error)}
    </p>
  );
  const connect = enabled && !connections.some(choosing) && (
    <button
      type="button"
      disabled={!!banks.busy}
      onClick={() => setConsenting(true)}
      className={PRIMARY}
    >
      {banks.busy === "connect"
        ? t("connecting")
        : connections.length
          ? t("connectAnother")
          : t("connect")}
    </button>
  );

  return (
    <>
      <div className="space-y-5">
        {!enabled && <p className="text-body text-muted">{t("paused")}</p>}
        {enabled &&
          connections
            .filter((bank) => bank.status === "needs_reconnect")
            .map((bank) => (
              <PageAlert
                key={bank.id}
                icon={Landmark}
                title={alert("one", { bank: bank.institutionName })}
                detail={`${alert("detail")}${stale(bank)}`}
                action={alert("action")}
                onClick={() => !banks.busy && void banks.reconnect(bank.id)}
              />
            ))}
        {enabled &&
          connections.some((bank) => bank.status !== "choosing" && !bank.showsBalances) && (
            <ShowBalances busy={!!banks.busy} onAccept={() => void banks.showBalances()} />
          )}
        <AccountRows
          title={a("cash")}
          accounts={accounts.filter((account) => account.type !== "credit")}
          selectedId={selectedId}
          onSelect={onSelect}
        />
        <AccountRows
          title={a("cards")}
          accounts={accounts.filter((account) => account.type === "credit")}
          selectedId={selectedId}
          onSelect={onSelect}
        />
        {connections.length > 0 ? (
          <section aria-label={t("title")}>
            <h2 className="px-1 pb-1.5 text-label font-semibold text-muted">{t("title")}</h2>
            <div className="rounded-[14px] border border-edge bg-card px-4">
              {connections.map((bank) => (
                <div key={bank.id} className="border-t border-edge py-3 first:border-t-0">
                  {choosing(bank) ? (
                    <BankAccountPicker
                      connection={bank}
                      onDone={reload}
                      onCancel={() => banks.cancel(bank.id)}
                    />
                  ) : (
                    <BankRow bank={bank} onManage={() => setManaging(bank.id)} />
                  )}
                </div>
              ))}
            </div>
            <div className="mt-3 space-y-3 empty:hidden">
              {!managed && errorLine}
              {connect}
            </div>
          </section>
        ) : (
          <div className="flex flex-col items-center rounded-[14px] border border-edge bg-card px-6 py-10 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-[16px] bg-track text-muted">
              <Landmark size={26} strokeWidth={1.8} aria-hidden="true" />
            </span>
            <p className="mt-4 max-w-[380px] text-body text-ink">{t("intro")}</p>
            <p className="mb-5 mt-1 max-w-[380px] text-body text-muted">{t("automatic")}</p>
            {errorLine && <div className="mb-3">{errorLine}</div>}
            {connect}
          </div>
        )}
      </div>
      {/* Outside the list, whose spacing would push these overlays down. */}
      {consenting && (
        <BankConsent
          onCancel={() => setConsenting(false)}
          onContinue={() => {
            setConsenting(false);
            void banks.connect();
          }}
        />
      )}
      {managed && (
        <ManageBank
          bank={managed}
          enabled={enabled}
          busy={!!banks.busy}
          error={banks.error}
          onClose={() => setManaging(null)}
          onReconnect={() => {
            // Plaid's window needs the keyboard, which this dialog would hold on to.
            setManaging(null);
            void banks.reconnect(managed.id);
          }}
          onDisconnect={() =>
            void banks.disconnect(managed.id).then((done) => done && setManaging(null))
          }
        />
      )}
    </>
  );
}

function BankRow({ bank, onManage }: { bank: BankConnection; onManage: () => void }) {
  const a = useTranslations("accounts");
  const t = useTranslations("settingsPage.banks");
  const updated = useLastUpdated(bank);
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <h3 className="break-words text-body font-semibold text-ink">{bank.institutionName}</h3>
        <p className="text-meta text-muted">
          {bank.status === "expiring" ? t("reconnectSoon") : updated}
        </p>
      </div>
      <button
        type="button"
        onClick={onManage}
        aria-label={a("manageBank", { bank: bank.institutionName })}
        className="min-h-11 flex-none rounded-[10px] border border-edge bg-track px-4 text-body font-semibold text-ink"
      >
        {a("manage")}
      </button>
    </div>
  );
}
