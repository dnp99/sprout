"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";

const action =
  "inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-label font-semibold hover:bg-track focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50 lg:min-h-8";

/** Section title with its quiet actions. Deleting is a rare task, so Manage
 *  reveals it on request instead of putting a trash icon beside every amount. */
export function BudgetSectionHeading({
  title,
  managing,
  onManage,
  addLabel,
  onAdd,
  disabled = false,
}: {
  title: string;
  managing: boolean;
  /** Omit when there is nothing to manage. */
  onManage?: () => void;
  addLabel: string;
  onAdd: () => void;
  disabled?: boolean;
}) {
  const t = useTranslations("budget");
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-2">
      <h3 className="text-label font-semibold text-muted">{title}</h3>
      <div className="-mr-2 flex items-center">
        {onManage && (
          <button
            type="button"
            disabled={disabled}
            onClick={onManage}
            aria-label={`${managing ? t("done") : t("manage")}: ${title}`}
            className={`${action} text-muted`}
          >
            {managing ? t("done") : t("manage")}
          </button>
        )}
        <button
          type="button"
          disabled={disabled}
          onClick={onAdd}
          className={`${action} text-primary`}
        >
          <Plus size={14} strokeWidth={2} aria-hidden="true" />
          {addLabel}
        </button>
      </div>
    </div>
  );
}
