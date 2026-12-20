import { formatMoney } from "./format";
import { DEFAULT_LOCALE, type AppLocale } from "./locale";
import { daysUntil, nextDueDate } from "./bills";
import type { RecurringItem } from "./types";

/**
 * The one or two plain sentences under Personal's budget ring. Copy is returned
 * as message **descriptors** into the `hero` catalog namespace, so this stays
 * pure and the component translates at the edge (plan 013 §D).
 */

/** Show the paycheck line when recurring income lands within this many days. */
const PAYDAY_WINDOW_DAYS = 5;
/** Rent on the 1st makes a straight-line projection absurd, so the pace warning
 * waits until a week of spending exists. */
const MIN_PACE_DAYS = 7;

/** A key in the `hero` namespace plus its ICU params. Emphasized figures use
 * rich-text `<b>` chunks in the message. */
export interface GuidanceMessage {
  key: string;
  params?: Record<string, string | number>;
}

/** Whole dollars: guidance speaks in round numbers ("$331", not "$331.47"). */
function roundedMoney(cents: number, locale: AppLocale): string {
  return formatMoney(Math.round(cents / 100) * 100, { locale });
}

/** The soonest active recurring income that lands within the payday window and
 *  before the month ends, or null. */
function findPayday(
  recurring: RecurringItem[],
  now: Date,
  daysLeft: number,
): { item: RecurringItem; days: number } | null {
  let best: { item: RecurringItem; days: number } | null = null;
  for (const item of recurring) {
    if (item.paused || !item.isIncome) continue;
    const days = daysUntil(nextDueDate(item, now), now);
    if (days < 0 || days > PAYDAY_WINDOW_DAYS || days > daysLeft) continue;
    if (!best || days < best.days) best = { item, days };
  }
  return best;
}

export function budgetGuidance(
  {
    daysLeft,
    budgetCents,
    spentCents,
  }: { daysLeft: number; budgetCents: number; spentCents: number },
  recurring: RecurringItem[] = [],
  now: Date = new Date(),
  locale: AppLocale = DEFAULT_LOCALE,
): GuidanceMessage[] {
  if (budgetCents <= 0) return [];
  const leftCents = budgetCents - spentCents;
  // Nothing left to pace: the ring already says by how much it's over.
  if (leftCents <= 0) return [{ key: "daysLeft", params: { days: daysLeft } }];

  const payday = findPayday(recurring, now, daysLeft);
  // `daysLeft` counts the days after today, which still needs its own share. With
  // a paycheck close by, the money only has to last until then.
  const dailyCents = leftCents / (payday?.days || daysLeft + 1);
  // Under a dollar, rounding would say "$0 a day" while money is left.
  const daily =
    dailyCents < 100
      ? formatMoney(Math.floor(dailyCents), { locale })
      : roundedMoney(dailyCents, locale);
  if (payday)
    return [
      { key: payday.days ? "dailyUntilPayday" : "daily", params: { daily } },
      {
        key: "payday",
        params: {
          days: payday.days,
          amount: formatMoney(Math.abs(payday.item.amountCents), { signed: true, locale }),
        },
      },
    ];

  const messages: GuidanceMessage[] = [{ key: "daily", params: { daily } }];
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daysElapsed = daysInMonth - daysLeft;
  if (daysElapsed >= MIN_PACE_DAYS) {
    // Only the overshoot is shown. A projected total beside the money left reads
    // as a second, competing "left" figure.
    const overCents = Math.round((spentCents * daysInMonth) / daysElapsed) - budgetCents;
    if (overCents >= 100)
      messages.push({ key: "paceOver", params: { over: roundedMoney(overCents, locale) } });
  }
  return messages;
}
