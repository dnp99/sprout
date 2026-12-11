"use client";
import { Fragment } from "react";
import { useTranslations } from "next-intl";
import { ChevronRight } from "lucide-react";
import type { ImportStep } from "./useImport";

/** Progress indicator for the personal import stepper (plan 034). Four steps —
 *  Upload → Map → Review → Done — centered and joined by arrows. Every step
 *  keeps its number; completed steps read as filled, and the current step adds
 *  a soft pill so it stands out. All states use theme tokens, so light and dark
 *  come for free. Purely presentational; the active step comes from the hook. */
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
    <ol
      className="mt-4 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-2"
      aria-label={t("stepperLabel")}
    >
      {ORDER.map((s, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <Fragment key={s}>
            <li
              aria-current={active ? "step" : undefined}
              className={`flex items-center gap-2 rounded-full py-1 pl-1 pr-3 transition ${
                active ? "bg-primary-soft" : ""
              }`}
            >
              <span
                className={`flex h-8 w-8 flex-none items-center justify-center rounded-full text-[13px] font-bold ${
                  done || active ? "bg-primary text-onprimary" : "bg-track text-subtle"
                }`}
              >
                {i + 1}
              </span>
              <span
                className={`text-[14px] font-semibold ${
                  active ? "text-primary-dark" : done ? "text-ink" : "text-subtle"
                }`}
              >
                {labels[s]}
              </span>
            </li>
            {i < ORDER.length - 1 && (
              <ChevronRight
                size={16}
                strokeWidth={2.4}
                aria-hidden="true"
                className={`flex-none ${done ? "text-primary" : "text-subtle/60"}`}
              />
            )}
          </Fragment>
        );
      })}
    </ol>
  );
}
