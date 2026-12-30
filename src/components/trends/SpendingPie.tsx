"use client";

import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import type { PieSlice } from "@/lib/pie-slices";
import { FULL_PIE_SLICES, PIE_SLICES, sliceInk } from "./trends-ui";
import type { RingPick } from "./useRingPick";

/** Half the gap between neighbouring slices, in hundredths of a turn. */
const GAP = 0.3;

/** The shape of the list below it, which is its legend: same order, same colours.
 * The list says everything the ring does, so the ring is hidden from assistive
 * technology and is only a shortcut for a pointer. A slice says what it is in the middle:
 * on touch with the first tap, and the second opens its records. */
export function SpendingPie({
  slices,
  totalCents,
  nameOf,
  onOpen,
  pick: { picked, pickProps },
  full = false,
}: {
  slices: PieSlice[];
  totalCents: number;
  nameOf: (key: string) => string;
  onOpen: (key: string) => void;
  /** Shared with the list, whose rows light up with their slices. */
  pick: RingPick["pick"];
  /** Larger, with more slices of their own. */
  full?: boolean;
}) {
  const t = useTranslations("trendsPage");
  const fmt = useFormatters();
  const slice = picked === null ? undefined : slices[picked];
  return (
    <div
      className={`relative mx-auto my-3 aspect-square ${full ? "w-[min(72vw,280px)] lg:w-[min(100%,62dvh,460px)]" : "w-[180px] lg:w-[280px]"}`}
      aria-hidden="true"
      data-spending-pie
    >
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        {slices.map(({ key, start, share }, index) => {
          const turn = share * 100;
          // A slice too thin for its gaps keeps its true width, never a neighbour's.
          const length = Math.max(Math.min(turn, 0.4), turn - GAP * 2);
          const ink = sliceInk(key === null ? null : index, full ? FULL_PIE_SLICES : PIE_SLICES);
          return (
            <circle
              key={key ?? "rest"}
              cx="50"
              cy="50"
              r="42.5"
              fill="none"
              pathLength={100}
              strokeWidth={14}
              strokeDasharray={`${length} ${100 - length}`}
              // Counted back from a full turn: older Safari ignores negative offsets.
              strokeDashoffset={100 - start * 100 - (turn - length) / 2}
              className={`transition-opacity ${key === null ? "" : "cursor-pointer"} ${picked === null || picked === index ? "" : "opacity-25"}`}
              style={{
                // Mono fills the picked slice, as its own grey can be paler than a faded black.
                stroke: picked === index ? `var(--chart-slice-picked, ${ink})` : ink,
                pointerEvents: "stroke",
              }}
              {...pickProps(index, key === null ? undefined : () => onOpen(key))}
            />
          );
        })}
      </svg>
      <div className="pointer-events-none absolute inset-[18%] flex flex-col items-center justify-center text-center">
        <span
          className={`${full ? "text-[24px] lg:text-[32px]" : "text-[17px] lg:text-[24px]"} font-bold tracking-[-.02em] tabular-nums text-ink`}
        >
          {fmt.money(slice?.cents ?? totalCents)}
        </span>
        <span
          className={`line-clamp-2 break-words ${full ? "text-label" : "text-meta"} leading-tight text-muted`}
        >
          {!slice ? t("pieTotal") : slice.key === null ? t("flowRest") : nameOf(slice.key)}
        </span>
      </div>
    </div>
  );
}
