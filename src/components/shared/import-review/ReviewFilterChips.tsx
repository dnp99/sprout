"use client";
import { useTranslations } from "next-intl";
import { Pill } from "@/components/ui/Pill";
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
    <div role="group" aria-label={t("reviewFilterLabel")} className="pill-row flex flex-wrap">
      {FILTERS.filter((f) => f.key === "all" || counts[f.key] > 0).map((f) => {
        const active = value === f.key;
        const attention = f.key === "needs";
        return (
          <Pill
            key={f.key}
            selected={active}
            tone={attention ? "attention" : "default"}
            onClick={() => onChange(f.key)}
          >
            {t(f.label)}
            <span className="tabular-nums opacity-80">{counts[f.key]}</span>
          </Pill>
        );
      })}
    </div>
  );
}
