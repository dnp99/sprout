"use client";

import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import type { TrendsPageModel } from "@/lib/trends-page";
import { trendsFocus } from "./trends-ui";

export interface TrendsFigure {
  label: string;
  value: string;
  tone?: "positive" | "negative";
  onOpen?: () => void;
}

/** What stands behind the headline, on one line under it: the same place whichever
 * side is showing, so switching never moves the switch. */
export function TrendsFigures({
  page,
  both,
  groupFigures,
  onAddIncome,
  onOpen,
}: {
  page: TrendsPageModel;
  both: boolean;
  /** Groups only: shown in place of net and saved. */
  groupFigures?: TrendsFigure[];
  /** Offered when a Personal period has no income. */
  onAddIncome?: () => void;
  onOpen: (figure: "side" | "other" | "net") => void;
}) {
  const t = useTranslations("trendsPage");
  const trends = useTranslations("trends");
  const fmt = useFormatters();
  const { incomeCents, expenseCents, netCents, savingsRatePct } = page.summary;
  const spendingSide = page.side === "spending";
  const income: TrendsFigure = {
    label: trends("income"),
    value: fmt.money(incomeCents),
    onOpen: () => onOpen(spendingSide ? "other" : "side"),
  };
  const spending: TrendsFigure = {
    label: trends("spending"),
    value: fmt.money(expenseCents),
    onOpen: () => onOpen(spendingSide ? "side" : "other"),
  };
  const net: TrendsFigure = {
    label: trends("net"),
    value: fmt.money(netCents, { signed: true }),
    tone: netCents < 0 ? "negative" : "positive",
    onOpen: () => onOpen("net"),
  };
  const saved: TrendsFigure = {
    label: t("savedShare"),
    value: savingsRatePct === null ? "—" : `${savingsRatePct}%`,
  };
  // Without income, net would only repeat spending as a loss and nothing could
  // be saved, so say what is missing instead.
  const noIncome = !groupFigures && incomeCents === 0;
  // The headline already shows one side; the first figure is always the other.
  const other = spendingSide ? income : spending;
  const own: TrendsFigure[] = both
    ? [income, spending, ...(groupFigures ? [] : [saved])]
    : noIncome
      ? spendingSide
        ? []
        : [spending]
      : groupFigures
        ? [other]
        : [other, net, saved];
  // The headline has already said that nothing was recorded at all.
  if (!groupFigures && !incomeCents && !expenseCents) return null;
  return (
    <div
      className="-mx-1.5 flex flex-wrap items-center gap-x-3 text-label text-muted"
      data-trends-figures
    >
      {[...own, ...(groupFigures ?? [])].map(({ label, value, tone, onOpen: open }) => {
        const Figure = open ? "button" : "div";
        return (
          <Figure
            key={label}
            type={open ? "button" : undefined}
            aria-haspopup={open ? "dialog" : undefined}
            onClick={open}
            className={`flex min-h-11 items-center gap-1.5 rounded-[8px] px-1.5 ${open ? `hover:bg-track ${trendsFocus}` : ""}`}
          >
            {label}
            <span
              className={`font-semibold tabular-nums ${tone === "positive" ? "text-green" : tone === "negative" ? "text-danger" : "text-ink"}`}
            >
              {value}
            </span>
          </Figure>
        );
      })}
      {noIncome && (
        <>
          {spendingSide && <span className="px-1.5">{t("noIncomeRecorded")}</span>}
          {onAddIncome && (
            <button
              type="button"
              onClick={onAddIncome}
              className={`min-h-11 rounded-[8px] px-1.5 font-semibold text-primary hover:bg-track ${trendsFocus}`}
            >
              {t("addIncome")}
            </button>
          )}
        </>
      )}
    </div>
  );
}
