import { formatMoney } from "./format";
import { DEFAULT_LOCALE, type AppLocale } from "./locale";

export interface MoneyAxisTick {
  value: number;
  label: string;
}

function niceCeiling(value: number): number {
  if (value <= 0) return 1000;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const normalized = value / magnitude;
  if (normalized <= 1) return magnitude;
  if (normalized <= 1.5) return 1.5 * magnitude;
  if (normalized <= 2) return 2 * magnitude;
  if (normalized <= 3) return 3 * magnitude;
  if (normalized <= 4) return 4 * magnitude;
  if (normalized <= 5) return 5 * magnitude;
  return 10 * magnitude;
}

/** Build a compact currency axis whose top tick is also the chart's scale max. */
export function buildMoneyAxis(
  maxCents: number,
  intervals = 4,
  locale: AppLocale = DEFAULT_LOCALE,
): {
  maxCents: number;
  ticks: MoneyAxisTick[];
} {
  const ceiling = niceCeiling(maxCents);
  const ticks = Array.from({ length: intervals + 1 }, (_, index) => index / intervals).map(
    (ratio) => {
      const value = Math.round(ceiling * ratio);
      return { value, label: formatMoney(value, { compact: true, locale }) };
    },
  );
  return { maxCents: ceiling, ticks };
}

/** A currency axis on both sides of zero. Both sides share one step, so equal
 * amounts are equally tall, and each side is only as deep as it needs. */
export function buildFlowAxis(upCents: number, downCents: number, locale?: AppLocale) {
  const step = buildMoneyAxis(Math.max(upCents, downCents), 2, locale).ticks[1].value;
  const down = Math.ceil(downCents / step);
  const count = Math.ceil(upCents / step) + down + 1;
  const ticks = Array.from({ length: count }, (_, index) => {
    const value = (index - down) * step;
    return { value, label: formatMoney(value, { compact: true, locale }) };
  });
  return { minCents: ticks[0].value, maxCents: ticks[count - 1].value, ticks };
}
