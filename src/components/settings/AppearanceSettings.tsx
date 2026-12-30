"use client";
import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { LanguageToggle } from "@/components/shared/LanguageToggle";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { useDesktop } from "@/hooks/useDesktop";
import {
  CATEGORY_ICONS,
  COLOR_MODES,
  resolveTransactionIcon,
  TRANSACTION_ICONS,
  type Preferences,
} from "@/lib/user/preferences";
import { useStore } from "@/state/store";
import { EditedHighlightSetting } from "./EditedHighlightSetting";
import { HomeNotesSetting } from "./HomeNotesSetting";
import { VisualThemePicker } from "./VisualThemePicker";

/** Settings → Appearance, also in `AppearanceDialog`, which needs no frame of its own. Everything above the line is saved with the account; the two switches
 *  below them stay on this device. */
export function AppearanceSettings({ framed = true }: { framed?: boolean }) {
  const t = useTranslations("settingsPage");
  const desktop = useDesktop();
  const themePref = useStore((s) => s.themePref);
  const categoryIcons = useStore((s) => s.user.categoryIcons ?? "emoji");
  // Until someone chooses, the selected option is what this layout shows.
  const transactionIcon = useStore((s) => resolveTransactionIcon(s.user.transactionIcon, desktop));
  const savePreferences = useStore((s) => s.savePreferences);
  const [failed, setFailed] = useState(false);
  const save = (choice: Preferences) => {
    setFailed(false);
    void savePreferences(choice).catch(() => setFailed(true));
  };
  return (
    <section
      className={`space-y-4 ${framed ? "rounded-[14px] border border-edge bg-card p-4" : ""}`}
    >
      <Setting label={t("visualTheme.label")}>
        <VisualThemePicker onChange={(visualTheme) => save({ visualTheme })} />
      </Setting>
      <Setting label={t("appearance")}>
        <SegmentedControl
          label={t("appearance")}
          value={themePref}
          onChange={(colorMode) => save({ colorMode })}
          options={COLOR_MODES.map((value) => ({
            value,
            label: t(`theme.${value === "system" ? "auto" : value}`),
          }))}
          shape="rounded"
          size="compact"
        />
      </Setting>
      <Setting label={t("icons.category")} hint={t("icons.categoryHint")}>
        <SegmentedControl
          label={t("icons.category")}
          value={categoryIcons}
          onChange={(value) => save({ categoryIcons: value })}
          options={CATEGORY_ICONS.map((value) => ({ value, label: t(`icons.${value}`) }))}
          shape="rounded"
          size="compact"
        />
      </Setting>
      <Setting label={t("icons.transaction")} hint={t("icons.transactionHint")}>
        <SegmentedControl
          label={t("icons.transaction")}
          value={transactionIcon}
          onChange={(value) => save({ transactionIcon: value })}
          options={TRANSACTION_ICONS.map((value) => ({
            value,
            label: t(value === "store" ? "icons.store" : "icons.categoryIcon"),
          }))}
          shape="rounded"
          size="compact"
        />
      </Setting>
      <Setting label={t("language")}>
        <LanguageToggle onChange={(language) => save({ language })} />
      </Setting>
      {failed && (
        <p role="alert" className="text-xs text-danger">
          {t("profile.errSave")}
        </p>
      )}
      <div className="border-t border-edge pt-2">
        <EditedHighlightSetting />
        <HomeNotesSetting />
      </div>
    </section>
  );
}

function Setting({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <span className="text-sm">
        <span className="font-medium">{label}</span>
        {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
      </span>
      {children}
    </div>
  );
}
