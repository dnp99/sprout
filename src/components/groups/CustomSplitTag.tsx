"use client";

import { useTranslations } from "next-intl";

/** Distinguishes a one-off split from a category rule wherever shares appear. */
export function CustomSplitTag() {
  const t = useTranslations("groups");
  return (
    <span className="inline-block shrink-0 rounded-full bg-track px-2 py-0.5 text-[10px] font-medium text-muted">
      {t("customSplitTag")}
    </span>
  );
}
