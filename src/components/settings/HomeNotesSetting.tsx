"use client";
import { useTranslations } from "next-intl";
import { Toggle } from "@/components/ui/controls";
import { useStore } from "@/state/store";

/** Turns the daily note on Personal and group Home on or off for this device. */
export function HomeNotesSetting() {
  const t = useTranslations("homeNotes");
  const enabled = useStore((s) => s.homeNotes);
  const setEnabled = useStore((s) => s.setHomeNotes);
  return (
    <div className="my-3 flex min-h-11 items-center justify-between gap-4 text-sm">
      <span>
        <span className="font-medium">{t("setting")}</span>
        <span className="mt-1 block text-xs text-muted">{t("settingHint")}</span>
      </span>
      <Toggle on={enabled} onClick={() => setEnabled(!enabled)} label={t("setting")} />
    </div>
  );
}
