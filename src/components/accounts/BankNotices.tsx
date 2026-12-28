"use client";
import { Landmark } from "lucide-react";
import { useTranslations } from "next-intl";
import { PageAlert } from "@/components/ui/PageAlert";
import { useFormatters } from "@/i18n/useFormatters";
import type { BankConnection } from "@/lib/bank-sync/dto";
import { localCalendarDate } from "@/lib/calendar";
import { formatPickerDay } from "@/lib/date-picker";
import type { LoadedBanks } from "./BanksReady";
import { ShowBalances } from "./ShowBalances";

/** What needs an answer before the balances below can be right: a new sign-in, or
 *  agreeing to balances. */
export function BankNotices({ status, banks }: Pick<LoadedBanks, "status" | "banks">) {
  const t = useTranslations("settingsPage.banks");
  const a = useTranslations("accounts");
  const alert = useTranslations("bankSignIn");
  const { locale } = useFormatters();
  const { enabled, connections } = status;
  if (!enabled) return <p className="text-body text-muted">{t("paused")}</p>;
  // Under a sign-in alert, since these balances will not change until it is dealt with.
  const stale = ({ accounts, lastSyncedAt }: BankConnection) =>
    lastSyncedAt && accounts.some((account) => account.balanceCents !== null)
      ? ` ${a("balancesFrom", { date: formatPickerDay(localCalendarDate(new Date(lastSyncedAt)), locale) })}`
      : "";
  return (
    <>
      {connections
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
      {connections.some((bank) => bank.status !== "choosing" && !bank.showsBalances) && (
        <ShowBalances busy={!!banks.busy} onAccept={() => void banks.showBalances()} />
      )}
    </>
  );
}

/** Why connecting, reconnecting or disconnecting did not work. */
export function BankProblem({ banks }: Pick<LoadedBanks, "banks">) {
  const t = useTranslations("settingsPage.banks");
  if (!banks.error) return null;
  return (
    <p role="alert" className="text-body text-danger">
      {t(banks.error)}
    </p>
  );
}
