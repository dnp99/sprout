"use client";
import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { BudgetBreakdown } from "./BudgetBreakdown";
import { BudgetRing } from "./BudgetRing";
import { DashboardCard } from "./DashboardCard";

/** Home's first card in both ledgers: spent and budget beside a ring of what's
 * left. Income is secondary because many people never record it, so it appears
 * only when the month has some. Each adapter supplies authorized cents. */
export function BudgetOverview({
  title,
  period,
  spent,
  budget,
  income,
  configured,
  spendingDeltaPct,
  savingsRatePct,
  note,
  loading = false,
  action,
  chart,
  footer,
}: {
  title: string;
  /** Omitted on desktop, where the page header already names the month. */
  period?: string;
  spent: number;
  budget: number;
  income: number;
  configured: boolean;
  /** Null when there is no earlier month to compare with. */
  spendingDeltaPct: number | null;
  savingsRatePct: number | null;
  /** Caveat shown with the sum, e.g. that a past month uses today's budget. */
  note?: string;
  loading?: boolean;
  action: ReactNode;
  /** The month's spending line: beside the figures, or below them when narrow. */
  chart?: ReactNode;
  /** Group: the signed-in member's own figures. */
  footer?: ReactNode;
}) {
  const t = useTranslations("dashboard"),
    fmt = useFormatters();
  // Also holds the ring's ledger context, which the portaled dialog needs for theme.
  const [open, setOpen] = useState<{ context?: string } | null>(null);
  const left = budget - spent;
  const over = left < 0;
  // Whole dollars fit the ring at every size. Rounded against the reader, so it
  // never promises more than is left; the breakdown has the exact cents.
  const ringValue = fmt.money((over ? Math.ceil(-left / 100) : Math.floor(left / 100)) * 100);
  const net = income - spent;
  return (
    <DashboardCard title={title} subtitle={period} action={action}>
      {loading ? (
        <SkeletonRows rows={3} />
      ) : (
        <div className="budget-summary-container">
          <div className="budget-summary" data-has-chart={chart ? true : undefined}>
            <div className="budget-summary-figures">
              <dl className="budget-figures">
                <div>
                  <dt className="text-label text-muted">{t("spent")}</dt>
                  <dd className="dashboard-budget-value text-ink">{fmt.money(spent)}</dd>
                </div>
                {configured && (
                  <div>
                    <dt className="text-label text-muted">{t("budget")}</dt>
                    <dd className="dashboard-budget-value text-ink">{fmt.money(budget)}</dd>
                  </div>
                )}
              </dl>
            </div>
            {chart}
            {configured && (
              <BudgetRing
                percent={budget > 0 ? (left / budget) * 100 : 0}
                over={over}
                value={ringValue}
                caption={t(over ? "over" : "left")}
                label={t(over ? "ringOver" : "ringLeft", {
                  amount: fmt.money(Math.abs(left)),
                  budget: fmt.money(budget),
                })}
                onClick={(event) =>
                  setOpen({
                    context:
                      event.currentTarget.closest<HTMLElement>("[data-ledger-context]")?.dataset
                        .ledgerContext,
                  })
                }
              />
            )}
            <div className="budget-summary-notes space-y-1 text-body text-muted empty:hidden">
              {!configured && <p>{t("budgetNotSet")}</p>}
              {income > 0 && (
                <p>
                  {t(net < 0 ? "incomeLess" : "incomeMore", {
                    income: fmt.money(income),
                    amount: fmt.money(Math.abs(net)),
                  })}
                </p>
              )}
            </div>
          </div>
          {footer}
        </div>
      )}
      {open && !loading && (
        <BudgetBreakdown
          spent={spent}
          budget={budget}
          income={income}
          spendingDeltaPct={spendingDeltaPct}
          savingsRatePct={savingsRatePct}
          note={note}
          context={open.context}
          onClose={() => setOpen(null)}
        />
      )}
    </DashboardCard>
  );
}
