"use client";
import { useTranslations } from "next-intl";
import { Check } from "lucide-react";
import type { ImportStep } from "./useImport";

/** Compact progress indicator for the personal import stepper (plan 034).
 *  Four evenly-spaced steps: Upload → Map → Review → Done. Purely
 *  presentational; the active step comes from the import hook. Group import
 *  doesn't render this. */
const ORDER: ImportStep[] = ["upload", "mapping", "review", "result"];

export function ImportStepper({ step }: { step: ImportStep }) {
  const t = useTranslations("importer");
  const labels: Record<ImportStep, string> = {
    upload: t("stepUpload"),
    mapping: t("stepMap"),
    review: t("stepReview"),
    result: t("stepDone"),
  };
  const current = ORDER.indexOf(step);
  return (
    <ol className="mt-4 flex items-center justify-between gap-2" aria-label={t("stepperLabel")}>
      {ORDER.map((s, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li
            key={s}
            className="flex items-center gap-2"
            aria-current={active ? "step" : undefined}
          >
            <span
              className={`flex h-6 w-6 flex-none items-center justify-center rounded-full text-[11px] font-bold ${
                active
                  ? "bg-primary text-onprimary"
                  : done
                    ? "bg-primary-soft text-primary-dark"
                    : "bg-track text-subtle"
              }`}
            >
              {done ? <Check size={12} strokeWidth={2.6} aria-hidden="true" /> : i + 1}
            </span>
            <span
              className={`text-[12.5px] font-semibold ${active ? "text-ink" : done ? "text-muted" : "text-subtle"}`}
            >
              {labels[s]}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
