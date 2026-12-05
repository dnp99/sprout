import { ChevronRight } from "lucide-react";

/** A shared compact summary tile keeps cash flow and spending equally dense. */
export function MobileReportStat({
  label,
  value,
  tone,
  filled,
  onOpen,
}: {
  label: string;
  value: string;
  tone?: "pos" | "primary";
  filled?: boolean;
  onOpen?: () => void;
}) {
  const Tile = onOpen ? "button" : "div";
  return (
    <Tile
      type={onOpen ? "button" : undefined}
      aria-haspopup={onOpen ? "dialog" : undefined}
      onClick={onOpen}
      className={`rounded-[10px] p-[10px_11px] ${filled ? "bg-green/[.13]" : "border border-edge"} ${onOpen ? "min-h-11 text-left hover:bg-track focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary" : ""}`}
    >
      <span className="flex items-start justify-between gap-1 text-[9px] font-semibold uppercase tracking-[.04em] text-muted">
        {label}
        {onOpen && <ChevronRight size={14} className="shrink-0" aria-hidden="true" />}
      </span>
      <span
        className={`mt-0.5 block text-[15px] font-bold tracking-[-.02em] tabular-nums ${tone === "pos" ? "text-green" : tone === "primary" ? "text-primary" : ""}`}
      >
        {value}
      </span>
    </Tile>
  );
}
