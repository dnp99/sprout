"use client";

import { useEffect, useId, useRef, useState, type PointerEvent } from "react";

const MARK = "data-chart-pick";

/** Which bar, slice or day a chart is describing. A mouse describes by pointing and opens with a
 * click. A finger cannot point, so its first tap describes and a second on the same mark
 * opens, or closes the details where there is nothing to open. Tapping anywhere else puts
 * the chart back. */
export function useChartPick<Key>() {
  // Its own, so that tapping one chart puts the others back.
  const chart = useId();
  const [picked, setPicked] = useState<Key | null>(null);
  /** The tap in progress. Read before its focus and mouse events change what is picked. */
  const tap = useRef<"first" | "again" | null>(null);

  useEffect(() => {
    if (picked === null) return;
    const clear = (event: Event) => {
      if (!(event.target as Element | null)?.closest?.(`[${MARK}="${chart}"]`)) setPicked(null);
    };
    document.addEventListener("pointerdown", clear);
    return () => document.removeEventListener("pointerdown", clear);
  }, [picked, chart]);

  /** For a chart that reads its own pointer. */
  const mark = { [MARK]: chart };

  /** `open` is left out for a mark with nothing behind it. */
  const pickProps = (key: Key, open?: () => void) => ({
    ...mark,
    onPointerEnter: (event: PointerEvent) => {
      if (event.pointerType === "mouse") setPicked(key);
    },
    onPointerLeave: (event: PointerEvent) => {
      if (event.pointerType === "mouse") setPicked(null);
    },
    onPointerDown: (event: PointerEvent) => {
      tap.current = event.pointerType === "mouse" ? null : picked === key ? "again" : "first";
    },
    onClick: () => {
      const first = tap.current === "first";
      const again = tap.current === "again";
      // The keyboard clicks without a pointer, so a tap must not outlive its own click.
      tap.current = null;
      if (first) return setPicked(key);
      if (!open) return again ? setPicked(null) : undefined;
      setPicked(null);
      open();
    },
  });

  /** For something beside the chart that stands for one of its marks, such as a legend row. Only
   * a mouse picks with it. Moving rather than entering, so a press, which clears the chart like
   * one anywhere else, does not leave it cleared under a pointer that is still there. */
  const pointProps = (key: Key) => ({
    onPointerMove: (event: PointerEvent) => {
      if (event.pointerType === "mouse") setPicked(key);
    },
    onPointerLeave: (event: PointerEvent) => {
      if (event.pointerType === "mouse") setPicked(null);
    },
  });
  return { picked, setPicked, mark, pickProps, pointProps };
}
