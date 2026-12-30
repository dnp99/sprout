"use client";

import { useDesktop } from "@/hooks/useDesktop";
import { CHART_GRID } from "./trends-ui";

export interface DetailPart {
  key: string;
  label: string;
  amount: string;
  ink: string;
}

/** The month or day pointed at, spelled out. It stands beside its mark, on the side with
 * more room, so it never covers what it describes. Shared by every Trends chart with a
 * money axis; its parent is the plot. */
export function ChartDetails({
  id,
  title,
  total,
  parts = [],
  atPct,
  clearPx,
}: {
  /** Set when the mark points at these details; otherwise it already says them itself. */
  id?: string;
  title: string;
  /** Beside the title, when one amount sums it up. */
  total?: string;
  parts?: DetailPart[];
  /** Centre of the mark along the plot, 0–100. */
  atPct: number;
  /** Space to keep between the mark's centre and the box. */
  clearPx: { phone: number; desktop: number };
}) {
  const desktop = useDesktop();
  const clear = `${desktop ? clearPx.desktop : clearPx.phone}px`;
  // Phones are too narrow for the box on either side of a middle mark, so it takes only the
  // room there is, up to the card's edge. The amounts' column is spare room on the left.
  const before = atPct > (desktop ? 50 : 40);
  const room = before ? `${atPct}% + 56px - ${clear}` : `${100 - atPct}% + 10px - ${clear}`;
  return (
    <div
      id={id}
      role="tooltip"
      aria-hidden={id ? undefined : true}
      className="pointer-events-none absolute top-0 z-20 w-max rounded-lg border bg-card px-2.5 py-2 text-meta text-ink shadow-lg"
      style={{
        borderColor: CHART_GRID,
        minWidth: `min(150px, ${room})`,
        maxWidth: `min(240px, ${room})`,
        ...(before
          ? { right: `calc(${100 - atPct}% + ${clear})` }
          : { left: `calc(${atPct}% + ${clear})` }),
      }}
    >
      <p className="flex flex-wrap justify-between gap-x-4 font-semibold">
        <span>{title}</span>
        {total && <span className="tabular-nums">{total}</span>}
      </p>
      {parts.length > 0 && (
        <ul className="mt-1 space-y-0.5">
          {parts.map((part) => (
            <li key={part.key} className="flex items-center gap-1.5">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ background: part.ink }}
                aria-hidden="true"
              />
              <span className="min-w-0 truncate text-muted">{part.label}</span>
              <span className="ml-auto pl-3 tabular-nums">{part.amount}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
