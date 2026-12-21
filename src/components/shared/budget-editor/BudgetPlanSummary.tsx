"use client";

import { useTranslations } from "next-intl";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { allocation } from "@/lib/budget";
import { formatMoney } from "@/lib/format";
import { useStore } from "@/state/store";

/** Allocated-of-limit progress, computed from what is typed right now. It stays
 *  on screen while the category list scrolls, in both ledgers. */
export function BudgetPlanSummary({
  allocations,
  limitCents,
}: {
  allocations: Record<string, number>;
  limitCents: number;
}) {
  const t = useTranslations("budget");
  const locale = useStore((s) => s.locale);
  const money = (cents: number) => formatMoney(cents, { locale });
  const { allocated, remaining, percent, over } = allocation(allocations, limitCents);
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-label font-medium text-muted">
        <span>
          {t.rich("allocatedOf", {
            allocated: money(allocated),
            limit: money(limitCents),
            strong: (chunks) => (
              <strong className="text-body font-semibold tabular-nums text-ink">{chunks}</strong>
            ),
          })}
        </span>
        <span
          aria-live="polite"
          className={`font-semibold tabular-nums ${over ? "text-danger" : "text-green"}`}
        >
          {over
            ? t("overBy", { amount: money(-remaining) })
            : t("leftToAllocate", { amount: money(remaining) })}
        </span>
      </div>
      <ProgressBar
        percent={over ? 100 : percent}
        color={over ? "var(--danger)" : "var(--pos)"}
        className="mt-2"
      />
    </div>
  );
}
