"use client";
import { PanelLeft, PanelRight, SquareCheckBig, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { HeaderActions } from "@/components/shared/HeaderActions";
import { ToolLabel, ToolTip } from "@/components/shared/ToolLabel";
import type { useTransactionPanels } from "@/hooks/useTransactionPanels";

const toggleClass = (on: boolean) =>
  `min-h-11 rounded-[10px] border border-edge text-[12.5px] font-semibold transition disabled:opacity-50 ${
    on ? "bg-primary-soft text-primary" : "bg-card text-ink hover:bg-track"
  }`;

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
      <button
        type="button"
        aria-pressed={on}
        disabled={disabled}
        onClick={onClick}
        className={`inline-flex items-center gap-2 px-3 ${toggleClass(on)}`}
      >
        <SquareCheckBig size={16} strokeWidth={2} aria-hidden="true" />
        <ToolLabel collapse="medium">{t(on ? "done" : "editMultiple")}</ToolLabel>
      </button>
    </div>
  );
}

/** Opens and closes the panels beside desktop Transactions, in either ledger. They sit in
 * the page's title row, each icon showing the side its panel is on. */
export function TransactionPanelButtons({
  panels: { open, toggle },
  income,
}: {
  panels: ReturnType<typeof useTransactionPanels>;
  /** The list on the left offers income sources instead of categories. */
  income: boolean;
}) {
  const t = useTranslations("txns");
  const button = (panel: "categories" | "summary", Icon: LucideIcon, name: string) => (
    <button
      type="button"
      aria-label={name}
      aria-pressed={open.includes(panel)}
      onClick={() => toggle(panel)}
      className={`relative flex w-11 items-center justify-center ${toggleClass(open.includes(panel))}`}
    >
      <Icon size={17} strokeWidth={2} aria-hidden="true" />
      <ToolTip collapse="always">{name}</ToolTip>
    </button>
  );
  return (
    <HeaderActions>
      <div className="transaction-panel-buttons flex gap-2" role="group" aria-label={t("panels")}>
        {button("categories", PanelLeft, t(income ? "incomeSourcesLabel" : "categoriesLabel"))}
        {button("summary", PanelRight, t("summary"))}
      </div>
    </HeaderActions>
  );
}
