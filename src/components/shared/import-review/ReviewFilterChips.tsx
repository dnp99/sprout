"use client";
import { useTranslations } from "next-intl";
import type { ReviewFilter } from "@/lib/import/display";

/** All · Needs a category · AI-suggested · Possible duplicates. Chips with a
 *  zero count are hidden (All always shows), so a clean file shows no noise. */
const FILTERS: { key: ReviewFilter; label: string }[] = [
  { key: "all", label: "reviewFilterAll" },
  { key: "needs", label: "reviewFilterNeeds" },
  { key: "ai", label: "reviewFilterAi" },
  { key: "duplicate", label: "reviewFilterDuplicate" },
];

export function ReviewFilterChips({
  counts,
  value,
  onChange,
}: {
  counts: Record<ReviewFilter, number>;
  value: ReviewFilter;
  onChange: (filter: ReviewFilter) => void;
}) {
  const t = useTranslations("importer");
  return (
    <div role="group" aria-label={t("reviewFilterLabel")} className="flex flex-wrap gap-1.5">
      {FILTERS.filter((f) => f.key === "all" || counts[f.key] > 0).map((f) => {
        const active = value === f.key;
        const attention = f.key === "needs";
        return (
          <button
            key={f.key}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(f.key)}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-semibold transition ${
              active
                ? "border-primary bg-primary text-onprimary"
                : attention
                  ? "border-soft-border bg-primary-soft text-primary hover:border-primary"
                  : "border-edge bg-card text-muted hover:bg-track hover:text-ink"
            }`}
          >
            {t(f.label)}
            <span className="tabular-nums opacity-80">{counts[f.key]}</span>
          </button>
        );
      })}
    </div>
  );
}
