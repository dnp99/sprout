"use client";
import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import { formatMoney } from "@/lib/format";
import type { DashboardMetric } from "./OverviewDashboard";

/** Shared building blocks for the two-card hero metrics row, used by both the
 * Personal and Group overviews so the ledgers present spending the same way. */

/** Builds the delta chip. Tone is semantic, not sign-based: pass
 * `goodWhenDown` for spending (a fall is good) and `false` for income (a rise is
 * good). A null change renders the neutral "no comparison yet" chip. */
export function useHeroDelta() {
  const t = useTranslations("dashboard");
  const fmt = useFormatters();
  return (pct: number | null, goodWhenDown: boolean): DashboardMetric["delta"] => {
    if (pct === null) return { label: t("noComparison"), tone: "muted" };
    const change = `${pct > 0 ? "+" : ""}${new Intl.NumberFormat(fmt.locale, {
      maximumFractionDigits: 1,
    }).format(pct)}`;
    const good = goodWhenDown ? pct < 0 : pct > 0;
    return { label: t("comparison", { change }), tone: good ? "positive" : "muted" };
  };
}

/** Net cash flow subline (under the Spending hero card). Signed, tinted by sign. */
export function NetCashFlowSub({ cents }: { cents: number }) {
  const t = useTranslations("dashboard");
  return (
    <span>
      {t("net")}{" "}
      <span className={cents < 0 ? "text-danger" : "text-green"}>
        {formatMoney(cents, { signed: true })}
      </span>
    </span>
  );
}

/** Savings rate subline (under the Income hero card). Hidden when income is 0. */
export function SavingsRateSub({ pct }: { pct: number | null }) {
  const t = useTranslations("dashboard");
  if (pct === null) return null;
  return <span>{t("savingsRate", { pct })}</span>;
}
