"use client";
import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import type { ListedAccount } from "@/lib/bank-sync/account-list";
import { formatPickerDay } from "@/lib/date-picker";

/** Normal for a savings account, so it says what would appear and from when. */
export function NoActivity({ accounts }: { accounts: ListedAccount[] }) {
  const t = useTranslations("accounts");
  const { locale } = useFormatters();
  const start = accounts.map(({ bank }) => bank.startDate).sort()[0];
  return (
    <>
      <p className="text-body text-ink">{t("noActivity")}</p>
      <p className="mt-1 text-label text-muted">
        {t("noActivityHint", { date: formatPickerDay(start, locale) })}
      </p>
    </>
  );
}
