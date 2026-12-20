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
  groupFigures,
  onOpenOther,
  onOpenNet,
}: {
  page: TrendsPageModel;
  groupFigures?: TrendsFigure[];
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
  const figures: TrendsFigure[] = [
    other,
    ...(groupFigures ?? [
      {
        label: trends("net"),
        value: fmt.money(netCents, { signed: true }),
        tone: netCents < 0 ? ("negative" as const) : ("positive" as const),
        onOpen: onOpenNet,
      },
      { label: t("savedShare"), value: savingsRatePct === null ? "—" : `${savingsRatePct}%` },
    ]),
  ];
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
    </div>
  );
}
