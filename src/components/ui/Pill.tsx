import type { ButtonHTMLAttributes, ReactNode } from "react";
import { X } from "lucide-react";

/** The one pill control: filter chips, quick-pick suggestions, the All/Expenses/
 * Income row, Saved, and import review filters all render this. Geometry,
 * touch target and state colours live in `pill.css`, so every pill changes
 * together. Non-interactive status badges are deliberately not pills.
 *
 * - `selected` makes it a toggle (`aria-pressed`) filled with the primary colour.
 * - `removable` adds a trailing ✕ that turns danger-red on hover/focus; the pill
 *   itself is the remove button, so callers must give it an accessible label.
 * - `tone="attention"` tints an unselected pill with the soft primary colour. */
export function Pill({
  selected,
  removable = false,
  tone = "default",
  icon,
  className = "",
  children,
  type = "button",
  ...rest
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-pressed"> & {
  selected?: boolean;
  removable?: boolean;
  tone?: "default" | "attention";
  icon?: ReactNode;
  children?: ReactNode;
}) {
  // `bg-primary text-onprimary` stay as classes (not only CSS) because the
  // Cozy/Elegant palettes key their selected-ring rules on `.bg-primary`.
  const state = removable
    ? "bg-primary-soft text-ink"
    : selected
      ? "bg-primary font-semibold text-onprimary"
      : tone === "attention"
        ? "bg-primary-soft font-medium text-primary"
        : "bg-card font-medium text-muted";
  return (
    <button
      type={type}
      aria-pressed={selected}
      data-pill=""
      data-pill-removable={removable || undefined}
      data-pill-tone={tone}
      // Keep the ring inset even under stronger palette-level focus rules.
      style={{ outlineOffset: "-2px", ...rest.style }}
      {...rest}
      className={`pill ${state} ${className}`}
    >
      {icon}
      {children}
      {removable && <X size={12} className="pill-remove shrink-0" aria-hidden="true" />}
    </button>
  );
}
