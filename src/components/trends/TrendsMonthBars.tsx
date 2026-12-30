"use client";

import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import { buildMoneyAxis } from "@/lib/chart-axis";
import type { SpendingBar } from "@/lib/spending-bars";
import type { TrendsMonthPoint } from "@/lib/trends-page";
import { LayeredMonthBar, MonthBar, MonthChart } from "./MonthChart";
import { CHART_INK, MIN_AXIS_CENTS, sliceInk } from "./trends-ui";

/** Spending only: what each bar is made of, and what a usual month comes to. */
export interface SpendingLayers {
  /** Category keys in the ring's order; null for everything else. */
  layers: (string | null)[];
  bars: SpendingBar[];
  averageCents: number | null;
}

/** One bar per month for the side on screen. Spending is split into the ring's
 * colours, so a tall month shows what made it tall. */
export function TrendsMonthBars({
  points,
  spending,
  slices,
  nameOf,
}: {
  points: TrendsMonthPoint[];
  spending: SpendingLayers | null;
  /** Colours in use here: the ring's own count on the card or in full screen. */
  slices: number;
  nameOf: (key: string) => string;
}) {
  const t = useTranslations("trendsPage");
  const fmt = useFormatters();
  // A usual month of nothing is not worth a line or a legend.
  const averageCents = Math.max(0, spending?.averageCents ?? 0) || null;
  // One category fills every bar, and the ring is left out then too.
  const layers = spending && spending.layers.length > 1 ? spending.layers : [];
  const inks = layers.map((key, index) => sliceInk(key === null ? null : index, slices));
  const layerName = (key: string | null) => (key === null ? t("flowRest") : nameOf(key));
  const axis = buildMoneyAxis(
    Math.max(MIN_AXIS_CENTS, ...points.map((point) => point.cents)),
    2,
    fmt.locale,
  );
  return (
    <>
      <MonthChart
        axis={axis}
        label={t("chartByMonth")}
        columns={points.map(({ key, cents }, index) => {
          const month = fmt.monthKey(key);
          const heightPct = (Math.max(0, cents) / axis.maxCents) * 100;
          return {
            key,
            name: t("monthAmount", { month, amount: fmt.money(cents) }),
            total: fmt.money(cents),
            // Refunds can bring a month to zero that still has categories to show.
            empty: !cents && !spending?.bars[index].layerCents.some(Boolean),
            parts: layers
              .map((layer, slot) => ({
                key: layer ?? "rest",
                label: layerName(layer),
                cents: spending!.bars[index].layerCents[slot],
                ink: inks[slot],
              }))
              .filter((part) => part.cents)
              .sort(
                (a, b) => Number(a.key === "rest") - Number(b.key === "rest") || b.cents - a.cents,
              )
              .map(({ cents: amount, ...part }) => ({ ...part, amount: fmt.money(amount) })),
            mark: layers.length ? (
              <LayeredMonthBar
                heightPct={heightPct}
                shares={spending!.bars[index].shares}
                inks={inks}
              />
            ) : (
              <MonthBar heightPct={heightPct} background={CHART_INK} />
            ),
          };
        })}
      >
        {averageCents !== null && (
          <span
            className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-ink opacity-70"
            style={{ bottom: `${(averageCents / axis.maxCents) * 100}%` }}
            aria-hidden="true"
            data-month-average
          />
        )}
      </MonthChart>
      {(layers.length > 0 || averageCents !== null) && (
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-label text-muted">
          {layers.map((key, index) => (
            <li key={key ?? "rest"} className="flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ background: inks[index] }}
                aria-hidden="true"
              />
              {layerName(key)}
            </li>
          ))}
          {averageCents !== null && (
            <li className="flex items-center gap-1.5">
              <span
                className="w-3.5 border-t-2 border-dashed border-ink opacity-70"
                aria-hidden="true"
              />
              {t("averageMonth", { amount: fmt.money(averageCents) })}
            </li>
          )}
        </ul>
      )}
    </>
  );
}
