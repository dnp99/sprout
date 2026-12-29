"use client";
import { useState } from "react";
import { Landmark } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useDesktop } from "@/hooks/useDesktop";
import { listAccounts } from "@/lib/bank-sync/account-list";
import type { BankConnection } from "@/lib/bank-sync/dto";
import { useStore } from "@/state/store";
import { AccountRow } from "./AccountRows";
import { BalanceEye } from "./Balance";
import { BankAccountPicker } from "./BankAccountPicker";
import { BankConsent } from "./BankConsent";
import { BankNotices, BankProblem } from "./BankNotices";
import { BANK_PRIMARY, BanksReady, type LoadedBanks } from "./BanksReady";
import { ManageBank, useLastUpdated } from "./ManageBank";
import { openAccounts } from "./open-accounts";

/** Settings → Banks: each bank with its accounts, and connecting or leaving one. */
export function BankList() {
  return <BanksReady>{(loaded) => <BankConnections {...loaded} />}</BanksReady>;
}

/** The Accounts page shows this too, until there is an account to list. */
export function BankConnections({ status, banks, reload }: LoadedBanks) {
  const t = useTranslations("settingsPage.banks");
  const router = useRouter();
  const desktop = useDesktop();
  const set = useStore((s) => s.set);
  const [consenting, setConsenting] = useState(false);
  const [managing, setManaging] = useState<string | null>(null);
  const { enabled, connections } = status;
  const choosing = (bank: BankConnection) => enabled && bank.status === "choosing";
  const managed = connections.find((bank) => bank.id === managing);
  const openAccount = (id: string) => {
    // A phone puts the account over this page, so its Back returns here.
    set({ selectedAccountId: id, ...(desktop ? {} : { mobileScreen: "accountDetail" }) });
    if (desktop) openAccounts(router.push);
  };
  const connect = enabled && !connections.some(choosing) && (
    <button
      type="button"
      disabled={!!banks.busy}
      onClick={() => setConsenting(true)}
      className={BANK_PRIMARY}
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
      <div className="space-y-4">
        <BankNotices status={status} banks={banks} />
        {connections.length > 0 ? (
          <>
            <div className="flex items-center justify-between gap-3 px-1">
              <p className="text-label text-muted">{t("automatic")}</p>
              <BalanceEye accounts={listAccounts(status)} />
            </div>
            {connections.map((bank) => (
              <section
                key={bank.id}
                aria-label={bank.institutionName}
                className="overflow-hidden rounded-[14px] border border-edge bg-card"
              >
                {choosing(bank) ? (
                  <div className="px-4 py-3">
                    <BankAccountPicker
                      connection={bank}
                      onDone={reload}
                      onCancel={() => banks.cancel(bank.id)}
                    />
                  </div>
                ) : (
                  <>
                    <BankHeading bank={bank} onManage={() => setManaging(bank.id)} />
                    {listAccounts({ enabled, connections: [bank] }).map((account) => (
                      <AccountRow
                        key={account.id}
                        account={account}
                        underBank
                        onSelect={openAccount}
                      />
                    ))}
                  </>
                )}
              </section>
            ))}
            <div className="space-y-3 empty:hidden">
              {!managed && <BankProblem banks={banks} />}
              {connect}
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center rounded-[14px] border border-edge bg-card px-6 py-10 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-[16px] bg-track text-muted">
              <Landmark size={26} strokeWidth={1.8} aria-hidden="true" />
            </span>
            <p className="mt-4 max-w-[380px] text-body text-ink">{t("intro")}</p>
            <p className="mb-5 mt-1 max-w-[380px] text-body text-muted">{t("automatic")}</p>
            <div className="mb-3 empty:hidden">
              <BankProblem banks={banks} />
            </div>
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

function BankHeading({ bank, onManage }: { bank: BankConnection; onManage: () => void }) {
  const a = useTranslations("accounts");
  const t = useTranslations("settingsPage.banks");
  const updated = useLastUpdated(bank);
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3">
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
