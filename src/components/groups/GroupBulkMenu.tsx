"use client";

import {
  CalendarDays,
  Copy,
  Download,
  ListChecks,
  Tag,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";

const rowClass =
  "flex min-h-11 w-full items-center gap-3 rounded-[8px] px-3 text-left text-[12.5px] font-medium hover:bg-track disabled:opacity-45";

/** Bulk actions as one action per line, like a record's row menu, in the desktop
 * dialog and the phone Actions panel.
 * Rows need no outline, which Cozy and light Elegant draw transparent. An action
 * without a handler isn't available for this selection and is left out. */
export function GroupBulkMenu({
  disabled,
  onSelectMatches,
  onCategory,
  onDate,
  onCopy,
  onExport,
  onDelete,
}: {
  disabled: boolean;
  onSelectMatches?: () => void;
  onCategory?: () => void;
  onDate?: () => void;
  onCopy?: () => void;
  onExport: () => void;
  onDelete?: () => void;
}) {
  const t = useTranslations("groups"),
    txns = useTranslations("txns");
  const rows: [LucideIcon, string, (() => void) | undefined][] = [
    [ListChecks, t("bulkSelectMatches"), onSelectMatches],
    [Tag, txns("setCategory"), onCategory],
    [CalendarDays, t("bulkDate"), onDate],
    [Copy, t("bulkCopy"), onCopy],
    [Download, t("bulkExport"), onExport],
  ];
  return (
    // Pulled out by the row padding, so icons line up with the title above.
    <div className="-mx-3 -mb-3 -mt-1">
      {rows.map(
        ([Icon, label, onClick]) =>
          onClick && (
            <button
              key={label}
              type="button"
              disabled={disabled}
              onClick={onClick}
              className={`${rowClass} text-ink`}
            >
              <Icon size={16} strokeWidth={2} aria-hidden="true" />
              {label}
            </button>
          ),
      )}
      {onDelete && (
        <>
          <div aria-hidden="true" className="mx-3 my-1.5 h-px bg-track" />
          <button
            type="button"
            data-destructive-action=""
            disabled={disabled}
            onClick={onDelete}
            className={`${rowClass} text-danger`}
          >
            <Trash2 size={16} strokeWidth={2} aria-hidden="true" />
            {txns("delete")}
          </button>
        </>
      )}
    </div>
  );
}
