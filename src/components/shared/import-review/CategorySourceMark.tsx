import { FileText, History, Sparkles, Tags, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { CategorySource, ReviewRow } from "@/lib/import/types";

type Reason = { icon: LucideIcon; label: string };
const FILE: Reason = { icon: FileText, label: "reviewFromFile" };
const REASONS: Record<NonNullable<CategorySource>, Reason> = {
  explicit: FILE,
  preset: FILE,
  rule: { icon: Tags, label: "reviewFromRule" },
  history: { icon: History, label: "reviewFromHistory" },
  ai: { icon: Sparkles, label: "reviewAiSuggested" },
};

/** Why a row has its category. AI is a guess worth checking, so only it takes
 *  the accent colour; a category picked by hand has no mark. */
export function CategorySourceMark({ source }: { source: CategorySource }) {
  const t = useTranslations("importer");
  if (!source) return null;
  const { icon: Icon, label } = REASONS[source];
  return (
    <span
      title={t(label)}
      className={`flex-none ${source === "ai" ? "text-primary" : "text-subtle"}`}
    >
      <Icon size={13} strokeWidth={2.2} role="img" aria-label={t(label)} />
    </span>
  );
}

/** Names the marks used in this file, because touch has no tooltip. */
export function CategorySourceKey({ rows }: { rows: readonly ReviewRow[] }) {
  const t = useTranslations("importer");
  const used = new Set(rows.map((row) => row.categorySource));
  const shown = (["explicit", "preset", "rule", "history", "ai"] as const)
    .filter((source) => used.has(source))
    // The file's own category and its preset map read as one reason.
    .filter((source) => source !== "preset" || !used.has("explicit"));
  if (shown.length === 0) return null;
  return (
    <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-meta text-muted">
      {shown.map((source) => {
        const { icon: Icon, label } = REASONS[source];
        return (
          <li key={source} className="flex items-center gap-1.5">
            <Icon
              size={13}
              strokeWidth={2.2}
              aria-hidden="true"
              className={source === "ai" ? "text-primary" : "text-subtle"}
            />
            {t(label)}
          </li>
        );
      })}
    </ul>
  );
}
