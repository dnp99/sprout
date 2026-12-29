"use client";

import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import { currentMonthKey } from "@/lib/trends";

/** Changing a past month also changes the ones after it, which its name alone doesn't say. */
export function PastMonthHint({ month }: { month: string }) {
  const t = useTranslations("budget");
  const fmt = useFormatters();
  if (month >= currentMonthKey()) return null;
  return (
    <p className="mt-1.5 text-label font-medium text-muted">
      {t("pastMonthHint", { month: fmt.monthKey(month) })}
    </p>
  );
}
