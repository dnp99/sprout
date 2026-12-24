"use client";

import { ChevronDown, type LucideIcon } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { PageAlertBody, PageAlertClose } from "./PageAlert";

export interface PageAlertItem {
  id: string;
  label: ReactNode;
  note?: ReactNode;
}

/** Several alerts of one kind in the space of one, so they never push the page
 * down. The list opens inside the card and scrolls; one close button clears all. */
export function PageAlertSummary({
  icon,
  title,
  detail,
  items,
  viewLabel,
  hideLabel,
  onDismiss,
  dismissLabel,
}: {
  icon: LucideIcon;
  title: ReactNode;
  detail?: ReactNode;
  items: PageAlertItem[];
  viewLabel: string;
  hideLabel: string;
  onDismiss: () => void;
  dismissLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  return (
    <div className="page-alert page-alert-summary rounded-[14px]">
      <div className="page-alert-row">
        {/* Only the message is announced, not the list when it opens. */}
        <PageAlertBody icon={icon} title={title} detail={detail} role="status" />
        <button
          type="button"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          onClick={() => setOpen((value) => !value)}
          className="page-alert-action page-alert-close flex min-h-11 flex-none items-center gap-1 rounded-[8px] px-2 text-body font-semibold"
        >
          {open ? hideLabel : viewLabel}
          <ChevronDown
            size={14}
            strokeWidth={2}
            aria-hidden="true"
            className={`transition-transform ${open ? "rotate-180" : ""}`}
          />
        </button>
        <PageAlertClose onClick={onDismiss} label={dismissLabel} />
      </div>
      {open && (
        <ul id={listId} className="page-alert-list slim-scrollbar text-label text-ink">
          {items.map((item) => (
            <li key={item.id}>
              <span className="min-w-0 break-words">{item.label}</span>
              {item.note && (
                <span className="page-alert-detail min-w-0 max-w-[50%] break-words text-right">
                  {item.note}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
