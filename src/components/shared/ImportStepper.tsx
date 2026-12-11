"use client";
import { Fragment } from "react";
import { useTranslations } from "next-intl";
import type { ImportStep } from "./useImport";

/** Progress indicator for the personal import stepper (plan 034). Four steps —
 *  Upload → Map → Review → Done — grouped compactly (not stretched across the
 *  width) with connectors between them. Every step keeps its number; the
 *  current one is highlighted with a soft pill so it reads at a glance. Purely
 *  presentational; the active step comes from the import hook. */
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
    <ol className="mt-4 flex flex-wrap items-center gap-x-1 gap-y-2" aria-label={t("stepperLabel")}>
      {ORDER.map((s, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <Fragment key={s}>
            <li
              aria-current={active ? "step" : undefined}
              className={`flex items-center gap-2 rounded-full py-1 pl-1 pr-2.5 transition ${
                active ? "bg-primary-soft" : ""
              }`}
            >
              <span
                className={`flex h-7 w-7 flex-none items-center justify-center rounded-full text-[12px] font-bold ${
                  active
                    ? "bg-primary text-onprimary"
                    : done
                      ? "bg-primary/15 text-primary-dark"
                      : "bg-track text-subtle"
                }`}
              >
                {i + 1}
              </span>
              <span
                className={`text-[13px] font-semibold ${
                  active ? "text-primary-dark" : done ? "text-ink" : "text-subtle"
                }`}
              >
                {labels[s]}
              </span>
            </li>
            {i < ORDER.length - 1 && (
              <span
                aria-hidden="true"
                className={`h-px w-5 flex-none sm:w-8 ${done ? "bg-primary/40" : "bg-edge"}`}
              />
            )}
          </Fragment>
        );
      })}
    </ol>
  );
}
