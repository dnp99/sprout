"use client";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import { Modal } from "@/components/ui/overlays";

function Row({ label, value, tone = "text-ink" }: { label: string; value: string; tone?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 text-body">
      <dt className="text-muted">{label}</dt>
      <dd className={`text-right tabular-nums ${tone}`}>{value}</dd>
    </div>
  );
}

/** The sums behind the budget ring, to the cent. */
export function BudgetBreakdown({
  spent,
  budget,
  income,
  spendingDeltaPct,
  savingsRatePct,
  note,
  context,
  onClose,
}: {
  spent: number;
  budget: number;
  income: number;
  spendingDeltaPct: number | null;
  savingsRatePct: number | null;
  note?: string;
  context?: string;
  onClose: () => void;
}) {
  const t = useTranslations("dashboard"),
    fmt = useFormatters();
  const exact = (cents: number) => fmt.money(cents, { forceCents: true });
  const left = budget - spent;
  const net = income - spent;
  const change =
    spendingDeltaPct === null
      ? null
      : `${spendingDeltaPct > 0 ? "+" : ""}${new Intl.NumberFormat(fmt.locale, {
          maximumFractionDigits: 1,
        }).format(spendingDeltaPct)}`;
  const total = "border-t border-edge pt-2 font-semibold";
  // Portaled so the phone's bottom bar and add button stay behind the dialog.
  return createPortal(
    <div data-ledger-context={context}>
      <Modal title={t("breakdownTitle")} onClose={onClose} width={380}>
        <dl className="space-y-2">
          <Row label={t("budget")} value={exact(budget)} />
          <Row label={t("spent")} value={exact(-spent)} />
          <div className={total}>
            <Row
              label={t(left < 0 ? "overBudget" : "leftToSpend")}
              value={exact(Math.abs(left))}
              tone={left < 0 ? "text-danger" : undefined}
            />
          </div>
        </dl>
        {income > 0 && (
          <dl className="mt-5 space-y-2">
            <Row label={t("income")} value={exact(income)} />
            <Row label={t("spent")} value={exact(-spent)} />
            <div className={total}>
              <Row
                label={t("incomeMinusSpent")}
                value={exact(net)}
                tone={net < 0 ? "text-danger" : "text-green"}
              />
            </div>
          </dl>
        )}
        <div className="mt-4 space-y-1 text-meta text-muted empty:hidden">
          {change !== null && <p>{t("spendingComparison", { change })}</p>}
          {savingsRatePct !== null && savingsRatePct >= 0 && (
            <p>{t("savingsRate", { pct: savingsRatePct })}</p>
          )}
          {note && <p>{note}</p>}
        </div>
      </Modal>
    </div>,
    document.body,
  );
}
