type Variant = "plain" | "income" | "dark" | "primary";

const VARIANTS: Record<Variant, { card: string; label: string; value: string }> = {
  plain: { card: "bg-card", label: "text-muted", value: "text-ink" },
  income: { card: "bg-[var(--panel-mint)]", label: "text-green", value: "text-green" },
  dark: { card: "bg-surface", label: "text-subtle", value: "text-bg" },
  primary: { card: "bg-primary", label: "text-onprimary opacity-85", value: "text-onprimary" },
};

/** Labeled KPI tile used across the dashboard and mobile stat rows. */
export function StatCard({
  label,
  value,
  variant = "plain",
  valueClassName,
  className,
}: {
  label: string;
  value: string;
  variant?: Variant;
  /** Overrides the value color (e.g. green for Saved / Net). */
  valueClassName?: string;
  className?: string;
}) {
  const v = VARIANTS[variant];
  return (
    <div className={`rounded-[14px] px-3.5 py-2.5 ${v.card} ${className ?? ""}`}>
      <div className={`text-[10.5px] font-semibold uppercase tracking-wide ${v.label}`}>
        {label}
      </div>
      <div className={`mt-0.5 text-[22px] font-bold tabular-nums ${valueClassName ?? v.value}`}>
        {value}
      </div>
    </div>
  );
}
