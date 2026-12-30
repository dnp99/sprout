"use client";

import { useTranslations } from "next-intl";
import { EntitySymbol } from "@/components/ui/EntitySymbol";
import { ProgressBar } from "@/components/ui/ProgressBar";
import type { BudgetCategoryRow } from "@/lib/budget-view";
import { formatMoney } from "@/lib/format";
import { useStore } from "@/state/store";
import { FamilyToggle, HiddenOver, type FamilyDisclosure } from "./FamilyToggle";

export const METER = { over: "var(--danger)", near: "var(--warning)", ok: "var(--pos)" };

/** Makes a whole line pressable while its other controls stay separate above it. */
export const STRETCHED = "after:absolute after:inset-0 after:content-['']";

/** What is left, or how far over. Shared by rows, families and sections. */
export function BudgetLeft({ cents }: { cents: number }) {
  const t = useTranslations("budget");
  const locale = useStore((s) => s.locale);
  return (
    <span className={`font-semibold ${cents < 0 ? "budget-over" : "text-green"}`}>
      {cents < 0
        ? t("overBy", { amount: formatMoney(-cents, { locale }) })
        : t("leftToAllocate", { amount: formatMoney(cents, { locale }) })}
    </span>
  );
}

/** The link on rows without an amount. */
export function SetBudgetLink({ name, onClick }: { name: string; onClick: () => void }) {
  const t = useTranslations("budget");
  return (
    <button
      type="button"
      aria-label={t("setBudgetFor", { name })}
      onClick={onClick}
      className="relative z-10 min-h-11 flex-none px-1 text-[12px] font-semibold text-ink underline decoration-1 underline-offset-4 hover:text-muted"
    >
      {t("setBudgetShort")}
    </button>
  );
}

/** One category on phones, or a family's heading. Desktop has BudgetColumnsRow. Without a budget it shows spending and a
 *  way to set one, never a meter or an "over" amount. */
export function BudgetRow({
  row,
  name = row.name,
  onOpen,
  onSetBudget,
  hasBudget,
  nested = false,
  general = false,
  gutter = false,
  stacked = false,
  family,
}: {
  row: BudgetCategoryRow;
  name?: string;
  onOpen: (categoryId: string, general?: boolean) => void;
  onSetBudget?: (categoryId: string) => void;
  /** False when the whole month has no plan. */
  hasBudget: boolean;
  /** A subcategory under its family's heading. */
  nested?: boolean;
  /** Spending filed on the parent itself. */
  general?: boolean;
  /** Leaves room for the chevron that parents in this section have. */
  gutter?: boolean;
  /** Groups: keeps the amount under the name when "Set budget" would leave no room for it. */
  stacked?: boolean;
  family?: FamilyDisclosure;
}) {
  const t = useTranslations("budget");
  const locale = useStore((s) => s.locale);
  const money = (cents: number) => formatMoney(cents, { locale });
  const { status } = row;
  const planned = status === "over" || status === "near" || status === "ok";

  const opensInPlace = family?.count !== undefined;

  // Under its parent, a subcategory without an amount of its own is one short line.
  const canSet =
    !planned &&
    status !== "covered" &&
    !row.coveredBy &&
    hasBudget &&
    !!onSetBudget &&
    row.canBudget !== false;
  const inline = nested && !planned && !(stacked && canSet);

  // A family heading can have a planned total without a verdict of its own.
  const amounts =
    row.budgetCents > 0 && status !== "covered"
      ? t("budgetAndSpent", { budget: money(row.budgetCents), spent: money(row.spentCents) })
      : status === "unused"
        ? row.coveredBy
          ? t("coveredBy", { name: row.coveredBy })
          : t("noBudget")
        : hasBudget && status === "unbudgeted" && !nested && !opensInPlace
          ? `${t("spentAmount", { amount: money(row.spentCents) })} · ${t("noBudget")}`
          : t("spentAmount", { amount: money(row.spentCents) });

  return (
    <div
      className={`relative flex items-center gap-2 border-t border-edge pr-3.5 first:border-t-0 ${family ? "" : nested ? "pl-[75px]" : gutter ? "pl-[39px]" : "pl-3.5"}`}
    >
      {/* Under the section's own chevron. Its 44px reaches past the space it takes up. */}
      {family && (
        <FamilyToggle name={name} {...family} className="relative -mr-[13px] mt-1 self-start" />
      )}
      <button
        type="button"
        aria-expanded={opensInPlace ? family.open : undefined}
        onClick={opensInPlace ? family.onToggle : () => onOpen(row.categoryId, general)}
        className={`min-h-11 min-w-0 flex-1 py-3 text-left ${opensInPlace ? STRETCHED : ""}`}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div
              className={`flex items-center gap-2 text-[13px] text-ink ${nested ? "font-medium" : "font-semibold"}`}
            >
              <span className="flex h-7 w-7 flex-none items-center justify-center rounded-[8px] bg-track">
                <EntitySymbol emoji={row.emoji} />
              </span>
              <span className="truncate">{name}</span>
            </div>
            {!inline && (
              <div className="mt-1 text-[11px] font-medium text-muted">
                {opensInPlace && `${t("categoryCount", { count: family.count ?? 0 })} · `}
                {amounts}
                {!!family?.overCount && !family.open && " · "}
                <HiddenOver family={family} />
              </div>
            )}
          </div>
          <div className="flex-none pt-1 text-right text-[12px] font-medium text-muted">
            {inline
              ? amounts
              : (planned || (opensInPlace && row.budgetCents > 0)) && (
                  <BudgetLeft cents={row.remainingCents} />
                )}
          </div>
        </div>
        {planned && (
          <ProgressBar
            percent={row.progressPercent}
            color={METER[status]}
            height={6}
            className="mt-2"
          />
        )}
      </button>
      {canSet && <SetBudgetLink name={name} onClick={() => onSetBudget(row.categoryId)} />}
    </div>
  );
}
