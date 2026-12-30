"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { EditProfileForm } from "@/components/shared/EditProfileForm";
import { IconAction } from "@/components/ui/IconAction";
import { PersonalEmoji } from "@/components/ui/LedgerEmoji";
import { useStore } from "@/state/store";

/** The person's details, showing everything that Edit can change. */
export function ProfileCard() {
  const user = useStore((s) => s.user);
  const t = useTranslations("settingsPage");
  const [editing, setEditing] = useState(false);
  return (
    <section className="rounded-[14px] border border-edge bg-card p-4">
      {editing ? (
        <EditProfileForm onDone={() => setEditing(false)} />
      ) : (
        <>
          <div className="flex items-center gap-3">
            <PersonalEmoji size={32} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-ink">{user.name}</p>
              <p className="truncate text-xs text-muted">{user.email}</p>
            </div>
            <IconAction
              action="edit"
              className="rounded-[10px] bg-primary text-onprimary"
              label={t("editProfile")}
              type="button"
              onClick={() => setEditing(true)}
            />
          </div>
          <dl className="mt-4 flex items-center justify-between gap-3 border-t border-edge pt-4 text-sm">
            <dt className="text-muted">{t("profile.budgetCycle")}</dt>
            <dd className="font-medium capitalize text-ink">{t(`cycle.${user.budgetCycle}`)}</dd>
          </dl>
        </>
      )}
    </section>
  );
}
