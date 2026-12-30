"use client";

import { useTranslations } from "next-intl";
import type { LocalePref } from "@/lib/locale";
import { useStore } from "@/state/store";
import { Select } from "@/components/ui/Select";

/** Language picker shared by the web and mobile Settings. `compact` tightens it for the
 *  mobile row. */
export function LanguageToggle({
  onChange,
  compact = false,
}: {
  onChange: (language: LocalePref) => void;
  compact?: boolean;
}) {
  const t = useTranslations("settings.language");
  const localePref = useStore((s) => s.localePref);

  const options: { value: LocalePref; label: string }[] = [
    { value: "system", label: t("system") },
    { value: "en-CA", label: t("en-CA") },
    { value: "fr-CA", label: t("fr-CA") },
    { value: "zh-Hans", label: "简体中文" },
    { value: "zh-Hant", label: "繁體中文" },
  ];

  return (
    <Select
      aria-label={t("title")}
      value={localePref}
      onChange={(event) => onChange(event.target.value as LocalePref)}
      className={`min-h-11 rounded-[10px] border border-edge bg-track px-3 text-ink ${
        compact ? "max-w-[180px] text-[12px]" : "min-w-[180px] text-[13px]"
      }`}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </Select>
  );
}
