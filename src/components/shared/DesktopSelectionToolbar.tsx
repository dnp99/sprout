"use client";
import type { ReactNode } from "react";
import { MoreHorizontal, Trash2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Checkbox } from "@/components/ui/Checkbox";
import { SelectionStatus } from "./SelectionStatus";

export const selectionTriggerClass =
  "flex h-9 items-center gap-1.5 rounded-[8px] border border-edge bg-card px-3 text-[12.5px] font-semibold text-ink transition hover:bg-track disabled:cursor-not-allowed disabled:opacity-45";

/** The table header's checkbox, which this toolbar covers while records are selected. */
export interface SelectAllState {
  /** Everything listed is selected, or no more can be: the box then clears. */
  all: boolean;
  onSelect: () => void;
}

/** Both ledgers share the header chrome; domain actions remain with adapters. */
export function DesktopSelectionToolbar({
  count,
  hidden = 0,
  disabled,
  selectAll,
  onClear,
  children,
}: {
  count: number;
  hidden?: number;
  selectAll: SelectAllState;
  disabled?: boolean;
  onClear: () => void;
  children?: ReactNode;
}) {
  const t = useTranslations("txns");
  return (
    <section
      aria-label={t("bulkActions")}
      className="desktop-selection-toolbar relative flex min-h-9 w-full flex-wrap items-center gap-2"
    >
      <Checkbox
        checked={selectAll.all}
        mixed={count > 0 && !selectAll.all}
        disabled={disabled}
        onChange={selectAll.all ? onClear : selectAll.onSelect}
        label={t("selectAll")}
        className="h-9"
      />
      <span className="flex h-9 items-center pr-2 text-[13px] font-semibold text-ink">
        <SelectionStatus count={count} hidden={hidden} />
      </span>
      {children}
      <button
        type="button"
        hidden={!count}
        onClick={onClear}
        disabled={disabled}
        aria-label={t("clearSelection")}
        title={t("clearSelection")}
        className="ml-auto flex h-9 items-center gap-1.5 rounded-[8px] px-3 text-[12.5px] font-medium text-muted hover:bg-track hover:text-ink disabled:cursor-not-allowed disabled:opacity-45"
      >
        <X size={14} />
        {t("clear")}
      </button>
    </section>
  );
}

/** Opens the ledger's own confirmation; it never deletes by itself. */
export function SelectionDeleteButton({
  onClick,
  disabled,
}: {
  onClick: () => void;
  disabled?: boolean;
}) {
  const t = useTranslations("txns");
  return (
    <button
      type="button"
      data-destructive-action=""
      disabled={disabled}
      onClick={onClick}
      className={selectionTriggerClass.replace("text-ink", "text-danger")}
    >
      <Trash2 size={14} aria-hidden="true" />
      {t("delete")}
    </button>
  );
}

export function SelectionMoreButton({
  onClick,
  disabled,
  expanded,
  dialog = false,
}: {
  onClick: () => void;
  disabled?: boolean;
  expanded: boolean;
  dialog?: boolean;
}) {
  const t = useTranslations("txns");
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-expanded={expanded}
      aria-haspopup={dialog ? "dialog" : undefined}
      className={selectionTriggerClass}
    >
      <MoreHorizontal size={16} />
      {t("more")}
    </button>
  );
}
