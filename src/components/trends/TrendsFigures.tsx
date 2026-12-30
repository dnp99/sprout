"use client";

import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import type { TrendsPageModel } from "@/lib/trends-page";
import { trendsCard, trendsFocus } from "./trends-ui";

export interface TrendsFigure {
  label: string;
  value: string;
  tone?: "positive" | "negative";
  onOpen?: () => void;
}

/** Three supporting numbers in one quiet card, so the headline stays the headline. */
export function TrendsFigures({
  page,
  both,
  groupFigures,
  onAddIncome,
  onOpenOther,
  onOpenNet,
}: {
  page: TrendsPageModel;
  /** The main card already shows income, spending and net. */
  both: boolean;
  groupFigures?: TrendsFigure[];
  onAddIncome?: () => void;
  onOpenOther: () => void;
  onOpenNet: () => void;
}) {
  const t = useTranslations("trendsPage");
  const trends = useTranslations("trends");
  const fmt = useFormatters();
  const { incomeCents, expenseCents, netCents, savingsRatePct } = page.summary;
  // The headline already shows one side; the first figure is always the other.
  const other: TrendsFigure =
    page.side === "spending"
      ? { label: trends("income"), value: fmt.money(incomeCents), onOpen: onOpenOther }
      : { label: trends("spending"), value: fmt.money(expenseCents), onOpen: onOpenOther };
  // Without income, net would only repeat spending as a loss and nothing could
  // be saved, so say what is missing instead.
  const noIncome = !groupFigures && incomeCents === 0;
  const figures: TrendsFigure[] = [
    ...(both && !noIncome ? [] : [other]),
    ...(groupFigures ??
      (noIncome || both
        ? []
        : [
            {
              label: trends("net"),
              value: fmt.money(netCents, { signed: true }),
              tone: netCents < 0 ? ("negative" as const) : ("positive" as const),
              onOpen: onOpenNet,
            },
            { label: t("savedShare"), value: savingsRatePct === null ? "—" : `${savingsRatePct}%` },
          ])),
  ];
  if (!figures.length) return null;
  return (
    <div
      className={`${trendsCard} grid grid-cols-[repeat(3,auto)] gap-1 !p-1.5 lg:!p-2.5`}
      data-cozy-surface="butter"
      data-trends-figures
    >
      {figures.map(({ label, value, tone, onOpen }) => {
        const Figure = onOpen ? "button" : "div";
        return (
          <Figure
            key={label}
            type={onOpen ? "button" : undefined}
            aria-haspopup={onOpen ? "dialog" : undefined}
            onClick={onOpen}
            className={`flex min-h-11 min-w-0 flex-col items-start rounded-[8px] p-2 text-left ${onOpen ? `hover:bg-track ${trendsFocus}` : ""}`}
          >
            <span className="block text-meta font-medium text-muted">{label}</span>
            <span
              className={`mt-0.5 block text-[15px] font-bold tracking-[-.02em] tabular-nums [overflow-wrap:anywhere] lg:text-[18px] ${tone === "positive" ? "text-green" : tone === "negative" ? "text-danger" : "text-ink"}`}
            >
              {value}
            </span>
          </Figure>
        );
      })}
      {noIncome && (
        <div className="col-span-2 flex min-w-0 flex-wrap items-center justify-between gap-x-3 pl-2">
          <span className="py-1 text-meta font-medium text-muted">{t("noIncomeRecorded")}</span>
          {onAddIncome && (
            <button
              type="button"
              onClick={onAddIncome}
              className={`min-h-11 rounded-[8px] px-2 text-label font-semibold text-primary hover:bg-track ${trendsFocus}`}
            >
              {t("addIncome")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
