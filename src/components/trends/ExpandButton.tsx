"use client";

import { Maximize2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { trendsFocus } from "./trends-ui";

/** Opens a chart in full screen. Every chart on the page has one. */
export function ExpandButton({
  chart,
  onClick,
  className = "",
}: {
  /** The chart's name, so each button says which one it opens. */
  chart: string;
  onClick: () => void;
  className?: string;
}) {
  const label = useTranslations("trendsPage")("fullScreen", { chart });
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`flex h-11 w-11 flex-none items-center justify-center rounded-[8px] text-muted hover:bg-track hover:text-ink ${trendsFocus} ${className}`}
    >
      <Maximize2 size={16} strokeWidth={2} aria-hidden="true" />
    </button>
  );
}
