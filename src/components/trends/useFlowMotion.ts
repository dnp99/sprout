"use client";

import { useEffect, useRef, useState } from "react";
import { mixLayouts, type FlowLayout } from "@/lib/money-flow";

const DURATION_MS = 260;

const wantsMotion = () =>
  typeof window.matchMedia === "function" &&
  !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Glides the chart to its new layout when a category opens or closes. Script, not
 * CSS: Safari can't transition a strand's shape, and it must stay joined to its bar.
 * A new month or filter still appears at once. */
export function useFlowMotion(target: FlowLayout) {
  const [motion, setMotion] = useState<{ from: FlowLayout; at: number } | null>(null);
  const frame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  const eased = motion ? 1 - (1 - motion.at) ** 3 : 1;
  return {
    drawn: motion ? mixLayouts(motion.from, target, eased) : target,
    /** 0 to 1; 1 when still. */
    progress: eased,
    start(from: FlowLayout) {
      if (!wantsMotion()) return;
      cancelAnimationFrame(frame.current);
      setMotion({ from, at: 0 });
      let began: number | null = null;
      const step = (now: number) => {
        began ??= now;
        const at = (now - began) / DURATION_MS;
        setMotion(at >= 1 ? null : { from, at });
        if (at < 1) frame.current = requestAnimationFrame(step);
      };
      frame.current = requestAnimationFrame(step);
    },
  };
}
