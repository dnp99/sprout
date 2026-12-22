"use client";
import type { ReactNode } from "react";

/** Category and note share one bounded line; the complete text stays available
 * via the title and the existing record editor rather than increasing row height. */
export function RecordSummary({
  category,
  note,
  date,
  highlightDate = false,
  share,
}: {
  category: string;
  note?: string | null;
  date?: string;
  highlightDate?: boolean;
  /** The member's part of a group expense; never truncated by a long note. */
  share?: ReactNode;
}) {
  const details = [category, note?.trim(), date].filter(Boolean).join(" · ");
  return (
    <span
      className="flex min-w-0 items-baseline gap-1 text-meta font-normal leading-4 text-muted"
      title={details}
    >
      <span className="min-w-0 truncate">
        {[category, note?.trim()].filter(Boolean).join(" · ")}
      </span>
      {share && <span className="shrink-0">· {share}</span>}
      {date && (
        <span className="shrink-0">
          · <span className={highlightDate ? "font-medium text-ink" : undefined}>{date}</span>
        </span>
      )}
    </span>
  );
}
