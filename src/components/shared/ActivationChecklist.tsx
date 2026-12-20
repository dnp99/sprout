"use client";

import { Check, ChevronDown, ChevronRight } from "lucide-react";
import { useState } from "react";
import { trackEvent } from "@/lib/analytics";
import { useTranslations } from "next-intl";

/** One first-run setup task. `done` is derived from real data (budget set, a
 *  transaction exists, …); `required` tasks mark the core setup milestones. */
export interface ActivationItem {
  key: string;
  label: string;
  done: boolean;
  /** Core setup milestones determine when Home can hide onboarding.
   * Optional items remain accessible from the Settings checklist. */
  required?: boolean;
  onClick: () => void;
  /** Learning steps are acknowledged separately from opening their feature. */
  onComplete?: () => void;
}

/** Home hides this card after core setup; Settings explicitly retains the full
 * checklist so optional tasks and tutorials remain discoverable. */
export function ActivationChecklist({
  items,
  className,
  subtitle,
  hideWhenComplete = true,
  initiallyExpanded = false,
  compact = false,
}: {
  items: ActivationItem[];
  className?: string;
  subtitle?: string;
  hideWhenComplete?: boolean;
  initiallyExpanded?: boolean;
  /** Desktop Home: one line naming the next step, until the list is opened. */
  compact?: boolean;
}) {
  const t = useTranslations("checklist");
  const activationDone = items.filter((i) => i.required).every((i) => i.done);
  const doneCount = items.filter((i) => i.done).length;
  const progress = items.length > 0 ? doneCount / items.length : 0;
  const circumference = 2 * Math.PI * 18;
  const offset = circumference * (1 - progress);
  const [collapsed, setCollapsed] = useState(!initiallyExpanded && activationDone);
  const [line, setLine] = useState(compact);
  const next = items.find((i) => !i.done);
  const resolvedSubtitle = activationDone ? t("essentialsDone") : subtitle;

  if (hideWhenComplete && activationDone) return null;

  if (line && next)
    return (
      <div
        className={`flex flex-wrap items-center justify-between gap-x-4 rounded-[14px] border border-edge bg-card px-4 py-1 text-body ${className ?? ""}`}
      >
        <p className="text-muted">
          <span className="font-semibold text-ink">
            {t("progress", { done: doneCount, total: items.length })}
          </span>{" "}
          <button
            type="button"
            onClick={() => {
              trackEvent("activation_item_clicked", { item: next.key });
              next.onClick();
            }}
            className="min-h-11 rounded-[8px] text-left font-medium hover:text-ink hover:underline"
          >
            {t("next", { task: next.label })}
          </button>
        </p>
        <button
          type="button"
          aria-expanded={false}
          onClick={() => setLine(false)}
          className="inline-flex min-h-11 items-center gap-1 rounded-[8px] font-medium text-primary"
        >
          {t("showAll")}
          <ChevronDown size={16} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
    );

  return (
    <div
      className={`shrink-0 overflow-hidden rounded-[14px] border border-edge bg-card ${className ?? ""}`}
    >
      <div className="flex items-start justify-between gap-4 px-4 pb-3 pt-4">
        <div className="min-w-0">
          <div className="text-[15px] font-bold text-ink">
            {activationDone ? t("youreSet") : t("getStarted")}
          </div>
          {resolvedSubtitle && (
            <div className="mt-1 text-[12px] font-medium text-muted">{resolvedSubtitle}</div>
          )}
        </div>

        <div className="relative flex h-14 w-14 flex-none items-center justify-center">
          <svg viewBox="0 0 44 44" className="h-14 w-14 -rotate-90">
            <circle cx="22" cy="22" r="18" fill="none" stroke="var(--edge)" strokeWidth="4" />
            <circle
              cx="22"
              cy="22"
              r="18"
              fill="none"
              stroke="var(--pos)"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-[14px] font-bold tabular-nums text-ink">
              {doneCount}/{items.length}
            </span>
          </div>
        </div>
      </div>

      <div className="border-t border-edge px-4 pb-2.5 pt-3">
        <button
          type="button"
          onClick={() => setCollapsed((value) => !value)}
          aria-expanded={!collapsed}
          className="mb-2 flex w-full items-center justify-between gap-3 text-left"
        >
          <span className="text-[11px] font-semibold uppercase tracking-[.05em] text-muted">
            {t("label")}
          </span>
          <ChevronDown
            size={16}
            strokeWidth={2.2}
            className={`text-muted transition-transform ${collapsed ? "-rotate-90" : ""}`}
          />
        </button>

        {!collapsed && (
          <div className="flex flex-col rounded-[12px] bg-track/45 py-1">
            {items.map((item) => (
              <div key={item.key} className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    trackEvent("activation_item_clicked", { item: item.key });
                    item.onClick();
                  }}
                  className="flex min-h-11 min-w-0 flex-1 items-center gap-3 px-4 py-2.5 text-left"
                >
                  {item.done ? (
                    <span className="flex h-5 w-5 flex-none items-center justify-center rounded-full bg-primary text-onprimary">
                      <Check size={13} strokeWidth={3} />
                    </span>
                  ) : (
                    <span className="h-5 w-5 flex-none rounded-full border-2 border-track" />
                  )}
                  <span
                    className={`flex-1 text-[13px] font-semibold ${
                      item.done ? "text-muted line-through" : "text-ink"
                    }`}
                  >
                    {item.label}
                  </span>
                  {!item.done && (
                    <ChevronRight size={16} strokeWidth={2} className="flex-none text-muted" />
                  )}
                </button>
                {item.onComplete && !item.done && (
                  <button
                    type="button"
                    onClick={item.onComplete}
                    aria-label={t("markLearned", { feature: item.label })}
                    className="mr-3 min-h-11 shrink-0 rounded-[8px] px-2 text-[11px] font-semibold text-primary hover:bg-card"
                  >
                    {t("gotIt")}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
