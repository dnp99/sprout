"use client";
import { ChartNoAxesColumn, ListFilter, SquareCheckBig, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { ToolLabel } from "@/components/shared/ToolLabel";
import type { useTransactionPanels } from "@/hooks/useTransactionPanels";

/** A toolbar button that stays pressed while what it controls is on. `collapse` names
 * the toolbar width at which only its icon stays (desktop-transactions.css). */
function ToolbarToggle({
  icon: Icon,
  on,
  disabled,
  onClick,
  collapse,
  children,
}: {
  icon: LucideIcon;
  on: boolean;
  collapse: "medium" | "narrow";
  disabled?: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-edge px-3 text-[12.5px] font-semibold transition disabled:opacity-50 ${
        on ? "bg-primary-soft text-primary" : "bg-card text-ink hover:bg-track"
      }`}
    >
      <Icon size={16} strokeWidth={2} aria-hidden="true" />
      <ToolLabel collapse={collapse}>{children}</ToolLabel>
    </button>
  );
}

/** Rows show no checkboxes until this is on. */
export function EditMultipleButton({
  on,
  disabled,
  onClick,
}: {
  on: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  const t = useTranslations("txns");
  return (
    <div className="flex">
      <ToolbarToggle
        icon={SquareCheckBig}
        on={on}
        disabled={disabled}
        onClick={onClick}
        collapse="medium"
      >
        {t(on ? "done" : "editMultiple")}
      </ToolbarToggle>
    </div>
  );
}

/** Opens and closes the panels beside desktop Transactions, in either ledger. */
export function TransactionPanelButtons({
  panels: { open, toggle },
  income,
}: {
  panels: ReturnType<typeof useTransactionPanels>;
  /** The list on the left offers income sources instead of categories. */
  income: boolean;
}) {
  const t = useTranslations("txns");
  return (
    <div className="flex gap-2" role="group" aria-label={t("panels")}>
      <ToolbarToggle
        icon={ListFilter}
        collapse="narrow"
        on={open.includes("categories")}
        onClick={() => toggle("categories")}
      >
        {t(income ? "incomeSourcesLabel" : "categoriesLabel")}
      </ToolbarToggle>
      <ToolbarToggle
        icon={ChartNoAxesColumn}
        collapse="narrow"
        on={open.includes("summary")}
        onClick={() => toggle("summary")}
      >
        {t("summary")}
      </ToolbarToggle>
    </div>
  );
}
