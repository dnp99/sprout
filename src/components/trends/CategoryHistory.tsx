"use client";

import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import { rangeLabel } from "@/lib/reports";
import type { categoryHistory } from "@/lib/trends-history";
import { changeTone } from "./TrendsHero";
import { CHART_INK, CHART_INK_SOFT } from "./trends-ui";
import { useTrendsLabels } from "./useTrendsLabels";

/** Six small bars above a category's transactions: is this month usual for it?
 * Amounts are written out, so nothing depends on hovering. */
export function CategoryHistory({
  history: { months, averageCents, current },
  name,
  ranged,
}: {
  history: ReturnType<typeof categoryHistory>;
  name: string;
  /** The page shows several months, so the change has to say which one it means. */
  ranged: boolean;
}) {
  const t = useTranslations("trendsPage");
  const fmt = useFormatters();
  const labels = useTrendsLabels(current);
  const delta = current.comparison.deltaCents;
  const maxCents = Math.max(1, averageCents ?? 0, ...months.map((point) => point.cents));
  const heightPct = (cents: number) => (Math.max(0, cents) / maxCents) * 100;
  return (
    <section
      className="mb-3 border-b border-edge pb-3"
      aria-label={t("historyOf", { name })}
      data-category-history
    >
      {delta !== null && (
        <p className={`mb-3 text-body font-medium ${changeTone(delta, current.side)}`}>
          {ranged ? `${fmt.monthKey(current.month)} · ${labels.delta}` : labels.delta}
        </p>
      )}
      <div className="flex flex-wrap justify-between gap-x-3 text-meta text-muted">
        <span>
          {rangeLabel(
            months.map((point) => point.key),
            fmt.locale,
          )}
        </span>
        {averageCents !== null && (
          <span className="flex items-center gap-1.5">
            <span
              className="w-3.5 border-t-2 border-dashed border-current opacity-70"
              aria-hidden="true"
            />
            {t("averageMonth", { amount: fmt.money(averageCents) })}
          </span>
        )}
      </div>
      <div className="relative mt-3">
        <ol className="flex">
          {months.map(({ key, cents }) => {
            const selected = key === current.month;
            return (
              <li key={key} className="min-w-0 flex-1 text-center text-meta">
                <span className="flex h-[88px] items-end justify-center border-b border-edge">
                  <span
                    className="block w-[64%] max-w-10 rounded-t-[4px]"
                    style={{
                      height: `${heightPct(cents)}%`,
                      minHeight: cents > 0 ? 3 : 0,
                      background: selected ? CHART_INK : CHART_INK_SOFT,
                    }}
                  />
                </span>
                <span
                  className={`mt-1.5 block ${selected ? "font-semibold text-ink" : "text-muted"}`}
                >
                  {fmt.shortMonthKey(key)}
                </span>
                <span
                  className={`block tabular-nums ${selected ? "font-semibold text-ink" : "text-muted"}`}
                >
                  {fmt.money(cents, { compact: true })}
                </span>
              </li>
            );
          })}
        </ol>
        {averageCents !== null && averageCents > 0 && (
          <span
            className="pointer-events-none absolute inset-x-0 top-0 h-[88px]"
            aria-hidden="true"
          >
            <span
              className="absolute inset-x-0 border-t-2 border-dashed border-ink opacity-50"
              style={{ bottom: `${heightPct(averageCents)}%` }}
            />
          </span>
        )}
      </div>
    </section>
  );
}
