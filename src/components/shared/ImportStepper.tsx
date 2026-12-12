"use client";
import { useTranslations } from "next-intl";
import { Check } from "lucide-react";
import type { ImportStep } from "./useImport";

/** Progress indicator for the personal import stepper (plan 034). Four steps —
 *  Upload → Map → Review → Done — as numbered circles joined by connector lines,
 *  labels underneath. Equal-width columns keep it on one row at phone widths
 *  (no wrapping). Completed steps show a check and fill their outgoing line;
 *  the current step is filled with a soft ring. Theme tokens only, so light and
 *  dark come for free. Lines and upcoming circles use `bg-track`, not
 *  `border-edge`: some themes (elegant light) make hairline borders transparent. Purely presentational; the active step comes from the hook. */
const ORDER: ImportStep[] = ["upload", "mapping", "review", "result"];

/** Group imports have no Review step: upload → map → done. */
export const GROUP_IMPORT_STEPS: ImportStep[] = ["upload", "mapping", "result"];

export function ImportStepper({
  step,
  complete = false,
  steps = ORDER,
}: {
  step: ImportStep;
  /** The import finished: every step, Done included, shows a check. */
  complete?: boolean;
  /** Which steps to show, in order (defaults to the personal four). */
  steps?: ImportStep[];
}) {
  const t = useTranslations("importer");
  const labels: Record<ImportStep, string> = {
    upload: t("stepUpload"),
    mapping: t("stepMap"),
    review: t("stepReview"),
    result: t("stepDone"),
  };
  const current = steps.indexOf(step);
  return (
    <ol
      className={`mx-auto mt-5 grid w-full ${steps.length === 3 ? "max-w-[480px] grid-cols-3" : "max-w-[640px] grid-cols-4"}`}
      aria-label={t("stepperLabel")}
    >
      {steps.map((s, i) => {
        const done = complete || i < current;
        const active = !complete && i === current;
        return (
          <li
            key={s}
            aria-current={active ? "step" : undefined}
            className="relative flex flex-col items-center gap-2"
          >
            {i < steps.length - 1 && (
              // Connector to the next circle: starts past this circle's edge
              // (16px radius + 8px gap) and stops the same distance short of
              // the next one, whose centre sits a full column to the right.
              <span
                aria-hidden="true"
                className={`absolute left-[calc(50%+24px)] right-[calc(-50%+24px)] top-4 h-[2px] -translate-y-1/2 rounded-full ${
                  done ? "bg-primary" : "bg-track"
                }`}
              />
            )}
            <span
              className={`step-indicator relative flex h-8 w-8 items-center justify-center rounded-full text-[13px] font-bold transition ${
                done
                  ? "bg-primary text-onprimary"
                  : active
                    ? "bg-primary text-onprimary ring-4 ring-primary-soft"
                    : "bg-track text-muted"
              }`}
            >
              {done ? <Check size={15} strokeWidth={3} aria-hidden="true" /> : i + 1}
            </span>
            <span
              className={`text-center text-[12.5px] leading-tight ${
                active
                  ? "font-bold text-ink"
                  : done
                    ? "font-semibold text-ink"
                    : "font-medium text-muted"
              }`}
            >
              {labels[s]}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
