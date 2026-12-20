import type { MouseEvent } from "react";
import { Info } from "lucide-react";

const RADIUS = 46;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** Starts full and empties as the budget is spent, so the arc always matches the
 * "left" figure in the middle; over budget it is full and red. Tapping it
 * shows the sum behind that figure. */
export function BudgetRing({
  percent,
  over,
  value,
  caption,
  label,
  onClick,
}: {
  /** Share of the budget still left, 0-100. */
  percent: number;
  over: boolean;
  value: string;
  caption: string;
  label: string;
  onClick: (event: MouseEvent<HTMLButtonElement>) => void;
}) {
  const filled = over ? 1 : Math.min(100, Math.max(0, percent)) / 100;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-haspopup="dialog"
      className="budget-ring"
      data-over={over || undefined}
    >
      <svg viewBox="0 0 104 104" aria-hidden="true">
        <circle cx="52" cy="52" r={RADIUS} className="budget-ring-track" />
        {/* A zero-length arc with round caps would still paint a dot. */}
        {filled > 0 && (
          <circle
            cx="52"
            cy="52"
            r={RADIUS}
            className="budget-ring-arc"
            strokeDasharray={`${filled * CIRCUMFERENCE} ${CIRCUMFERENCE}`}
          />
        )}
      </svg>
      <span className="budget-ring-text">
        <span className="budget-ring-value">{value}</span>
        <span className="inline-flex items-center gap-1 text-meta text-muted">
          {caption}
          <Info size={12} strokeWidth={2} aria-hidden="true" />
        </span>
      </span>
    </button>
  );
}
