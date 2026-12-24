"use client";
import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";

/** Both mobile ledgers keep totals on one line with the record count, wrapping
 * the count beneath when amounts or translations need the room. */
export function MobileTransactionTotals({
  spentCents,
  incomeCents,
}: {
  spentCents: number;
  incomeCents: number;
}) {
  const t = useTranslations("txns");
  const fmt = useFormatters();
  return (
    <dl className="mobile-transaction-totals flex flex-wrap gap-x-2.5 text-muted">
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-1">
        <dt className="text-meta">{t("spentLabel")}</dt>
        <dd className="text-body font-semibold tabular-nums text-ink">{fmt.money(spentCents)}</dd>
      </div>
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-1">
        <dt className="text-meta">{t("chipIncome")}</dt>
        <dd className="text-body font-semibold tabular-nums text-green">
          {fmt.money(incomeCents)}
        </dd>
      </div>
    </dl>
  );
}

export function MobileTransactionCount({ count, total }: { count: number; total: number }) {
  const t = useTranslations("txns");
  return (
    <span>{count === total ? t("summaryCount", { count }) : t("matchingCount", { count })}</span>
  );
}
